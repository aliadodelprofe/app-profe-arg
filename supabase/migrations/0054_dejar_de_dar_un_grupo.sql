-- ============================================================================
-- Migración 0054 — Dejar de dar un grupo
--
-- Un grupo regular no tenía fin: la app le seguía creando clases y cobros para
-- siempre, y no había dónde decirle que ese grupo no va más. Una formación terminaba
-- por su fecha, y nada más.
--
-- QUÉ PASA AL DEJARLO
--
--   las clases que venían   se borran, menos las que ya estaban canceladas
--   sus cobros por clase    se cancelan; lo que alguien ya hubiera pagado de esas
--                           clases le queda a favor
--   lo que ya se debe       se sigue debiendo, la cuota del mes incluida
--   los alumnos             siguen en el grupo. Así conservan lo que vieron ahí, y si
--                           el profe lo vuelve a dar en marzo no tiene que anotarlos
--                           de nuevo a todos
--
-- La clase de hoy no se toca: puede haberse dado hace un rato.
--
-- Y corrige dos cosas que tenían las formaciones, que ya terminaban:
--
--   a) LA CUOTA SEGUÍA CORRIENDO. asegurar_cargos() miraba hasta cuándo estaba anotado
--      el alumno y no hasta cuándo duraba el grupo. Una formación de dos meses con cuota
--      cobraba el tercero, el cuarto, y así.
--   b) El Resumen contaba como alumno activo al que sólo está en un grupo terminado.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. CUÁNDO SE DEJÓ
--
-- `groups.status` existe desde la 0003 y nunca nadie lo escribió. Acá tiene sus dos
-- valores, y la fecha va atada al estado: no puede haber una cosa sin la otra.
-- ----------------------------------------------------------------------------
alter table public.groups add column if not exists ended_on date;

update public.groups set status = 'active' where status not in ('active', 'ended');
update public.groups set ended_on = current_date where status = 'ended' and ended_on is null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conrelid = 'public.groups'::regclass and conname = 'groups_estado_valido'
  ) then
    alter table public.groups
      add constraint groups_estado_valido
      check ((status = 'active' and ended_on is null)
          or (status = 'ended'  and ended_on is not null));
  end if;
end $$;

comment on column public.groups.ended_on is
  'El día que el profe dejó de darlo (0054). Vacío mientras se da. No es end_date, que es '
  'hasta cuándo dura una formación.';


-- ----------------------------------------------------------------------------
-- 2. DEJAR DE DARLO
--
-- "security definer" porque cancela cobros y suelta plata imputada, todo junto o nada.
-- Por eso lo primero que mira es que el grupo sea de quien llama.
--
-- `p_hoy` viene de la app: la base cuenta los días en hora de Londres, y a las diez de
-- la noche acá para ella ya es mañana. Se acepta sólo un día de diferencia.
--
-- Devuelve cuántas clases borró.
-- ----------------------------------------------------------------------------
create or replace function public.dejar_de_dar_el_grupo(p_grupo_id uuid, p_hoy date)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_grupo  public.groups;
  v_cobros uuid[];
  v_clases int;
begin
  select * into v_grupo from public.groups
   where id = p_grupo_id
     and tenant_id in (select public.my_tenant_ids())
     for update;
  if v_grupo.id is null then
    raise exception 'Ese grupo no existe, o no pertenece a un espacio tuyo'
      using errcode = '42501';
  end if;
  if p_hoy is null or abs(p_hoy - current_date) > 1 then
    raise exception 'Esa fecha no es la de hoy';
  end if;
  if v_grupo.status <> 'active' then
    return 0;
  end if;

  -- El mismo candado que asegurar_clases(): que no esté creando justo ahora.
  perform pg_advisory_xact_lock(hashtext(p_grupo_id::text));

  -- Los cobros antes que las clases: al borrar la clase, el cobro pierde de cuál era.
  select array_agg(c.id) into v_cobros
    from public.charges c
    join public.sessions s on s.id = c.session_id
   where s.group_id = p_grupo_id
     and s.date > p_hoy
     and c.status = 'active';

  if v_cobros is not null then
    delete from public.payment_allocations where charge_id = any(v_cobros);
    update public.charges set status = 'cancelled' where id = any(v_cobros);
  end if;

  -- Las canceladas quedan: si vuelve a dar el grupo, ese día sigue cancelado.
  delete from public.sessions
   where group_id = p_grupo_id
     and date > p_hoy
     and status = 'scheduled';
  get diagnostics v_clases = row_count;

  update public.groups set status = 'ended', ended_on = p_hoy where id = p_grupo_id;

  -- Lo que quedó suelto se aplica ya a otra cosa que esa persona deba.
  perform public.asegurar_imputaciones(v_grupo.tenant_id);

  return v_clases;
end;
$$;

revoke all on function public.dejar_de_dar_el_grupo(uuid, date) from public, anon;
grant execute on function public.dejar_de_dar_el_grupo(uuid, date) to authenticated;

comment on function public.dejar_de_dar_el_grupo(uuid, date) is
  'El profe deja de dar un grupo: borra las clases que venían y cancela sus cobros. No toca '
  'lo que ya se debe ni saca a los alumnos.';


-- ----------------------------------------------------------------------------
-- 3. Y VOLVER A DARLO
--
-- Vuelve con los mismos alumnos, y las clases y los cobros se crean solos otra vez.
-- ----------------------------------------------------------------------------
create or replace function public.volver_a_dar_el_grupo(p_grupo_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_grupo public.groups;
begin
  select * into v_grupo from public.groups
   where id = p_grupo_id
     and tenant_id in (select public.my_tenant_ids())
     for update;
  if v_grupo.id is null then
    raise exception 'Ese grupo no existe, o no pertenece a un espacio tuyo'
      using errcode = '42501';
  end if;

  update public.groups set status = 'active', ended_on = null where id = p_grupo_id;

  perform public.asegurar_clases(p_grupo_id);
  perform public.asegurar_cargos(p_grupo_id);
  perform public.asegurar_imputaciones(v_grupo.tenant_id);
end;
$$;

revoke all on function public.volver_a_dar_el_grupo(uuid) from public, anon;
grant execute on function public.volver_a_dar_el_grupo(uuid) to authenticated;


-- ----------------------------------------------------------------------------
-- 4. LOS COBROS TERMINAN CON EL GRUPO
--
-- Es la función de la 0046 con dos cortes más: el grupo que se dejó de dar, y la cuota
-- de una formación que ya terminó. Va entera porque `create or replace function` no
-- sabe cambiar una línea.
-- ----------------------------------------------------------------------------
create or replace function public.asegurar_cargos(p_grupo_id uuid)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_meses  text[] := array['enero','febrero','marzo','abril','mayo','junio',
                           'julio','agosto','septiembre','octubre','noviembre','diciembre'];
  v_grupo  public.groups;
  v_ins    record;
  v_clase  record;
  v_desde  date;
  v_mes    date;
  v_creados int := 0;
begin
  select * into v_grupo from public.groups where id = p_grupo_id;
  if v_grupo.id is null then
    raise exception 'Ese grupo no existe, o no pertenece a un espacio tuyo';
  end if;

  -- Un grupo que ya no se da no cobra nada más.
  if v_grupo.status <> 'active' then
    return 0;
  end if;

  for v_ins in
    select e.id, e.student_id, e.billing_mode, e.start_date, e.end_date
      from public.enrollments e
     where e.group_id = p_grupo_id
       and e.status = 'active'
       and (e.end_date is null or e.end_date >= current_date)
  loop
    v_desde := greatest(current_date, coalesce(v_ins.start_date, current_date));

    -- ---------------------------------------------------------------- por mes
    if v_ins.billing_mode = 'per_period' and v_grupo.price_per_period is not null then
      v_mes := date_trunc('month', current_date)::date;   -- el mes EN CURSO

      if (v_ins.start_date is null or v_mes >= date_trunc('month', v_ins.start_date)::date)
         and (v_ins.end_date is null or v_mes <= v_ins.end_date)
         -- Ni un mes en el que la formación ya había terminado.
         and (v_grupo.end_date is null or v_mes <= v_grupo.end_date)
      then
        if not exists (
          select 1 from public.charges c
           where c.enrollment_id = v_ins.id
             and c.period = to_char(v_mes, 'YYYY-MM')
             and c.status = 'active'
        ) then
          insert into public.charges
            (tenant_id, enrollment_id, student_id, concept, amount, period, due_date)
          values
            (v_grupo.tenant_id, v_ins.id, v_ins.student_id,
             'Cuota ' || v_meses[extract(month from v_mes)] || ' ' || extract(year from v_mes),
             v_grupo.price_per_period,
             to_char(v_mes, 'YYYY-MM'),
             v_mes);
          v_creados := v_creados + 1;
        end if;
      end if;

    -- -------------------------------------------------------------- por clase
    elsif v_ins.billing_mode = 'per_session' and v_grupo.price_per_session is not null then
      select s.id, s.date into v_clase
        from public.sessions s
       where s.group_id = p_grupo_id
         and s.status = 'scheduled'
         and s.date >= v_desde
         and (v_ins.end_date is null or s.date <= v_ins.end_date)
       order by s.date, s.start_time nulls first
       limit 1;

      if v_clase.id is not null and not exists (
        select 1 from public.charges c
         where c.enrollment_id = v_ins.id
           and c.session_id = v_clase.id
           and c.status = 'active'
      ) then
        insert into public.charges
          (tenant_id, enrollment_id, student_id, session_id, concept, amount, due_date)
        values
          (v_grupo.tenant_id, v_ins.id, v_ins.student_id, v_clase.id,
           'Clase ' || to_char(v_clase.date, 'DD/MM/YYYY'),
           v_grupo.price_per_session,
           v_clase.date);
        v_creados := v_creados + 1;
      end if;
    -- ------------------------------------------------------------ pago único
    elsif v_ins.billing_mode = 'one_time' and v_grupo.price_one_time is not null then
      -- UNA sola vez, y nunca más. Se reconoce por period = 'unico': sin esa
      -- marca habría que preguntar "¿ya tiene algún cargo?", y eso lo
      -- bloquearía cualquier cargo suelto que el profesor le haya puesto
      -- —materiales, un recupero— y el taller quedaría sin cobrar.
      if not exists (
        select 1 from public.charges c
         where c.enrollment_id = v_ins.id
           and c.period = 'unico'
           and c.status = 'active'
      ) then
        insert into public.charges
          (tenant_id, enrollment_id, student_id, concept, amount, period, due_date)
        values
          (v_grupo.tenant_id, v_ins.id, v_ins.student_id,
           v_grupo.name,
           v_grupo.price_one_time,
           'unico',
           -- Vence hoy. Un taller que se paga entero se paga por adelantado:
           -- esa es la mitad de la razón por la que un profesor lo ofrece.
           current_date);
        v_creados := v_creados + 1;
      end if;

    end if;
  end loop;

  return v_creados;
end;
$$;


-- ----------------------------------------------------------------------------
-- 5. Y NO SE LE PREGUNTA A NADIE CÓMO PAGA ALGO QUE NO VA MÁS
--
-- La de la 0051 y la de la 0050, sin los grupos que se dejaron de dar.
-- ----------------------------------------------------------------------------
create or replace function public.invitaciones_pendientes()
returns table (
  student_id      uuid,
  escuela         text,
  disciplina      text,
  anotado_como    text,
  grupos          text,
  formas_de_pago  jsonb
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_correo text;
begin
  select u.email into v_correo
    from auth.users u
   where u.id = auth.uid()
     and u.email_confirmed_at is not null;

  if v_correo is null then
    return;
  end if;

  return query
    select s.id,
           t.name,
           (select string_agg(
                     d.name || coalesce(' ' || td.nota, ''),
                     ' · ' order by d.orden, d.name)
              from public.tenant_disciplines td
              join public.disciplines d on d.slug = td.slug
             where td.tenant_id = t.id),
           case when lower(btrim(s.full_name)) = lower(btrim(s.email))
                then null else s.full_name end,
           coalesce(
             (select string_agg(distinct g.name, ', ')
                from public.enrollments e
                join public.groups g on g.id = e.group_id
               where e.student_id = s.id and e.status = 'active'
                 and g.status = 'active'),
             'sin grupo todavía'),
           coalesce(
             (select jsonb_agg(
                       jsonb_build_object(
                         'grupo_id',     g.id,
                         'grupo',        g.name,
                         'modo',         x.billing_mode,
                         'desde',        x.start_date,
                         'por_clase',    g.price_per_session,
                         'por_mes',      g.price_per_period,
                         'todo_junto',   g.price_one_time,
                         'cuota_desde',  public.desde_cuando_la_cuota(g.id)
                       ) order by g.name)
                from (select distinct on (e.group_id)
                             e.group_id, e.billing_mode, e.start_date
                        from public.enrollments e
                       where e.student_id = s.id and e.status = 'active'
                         and (e.end_date is null or e.end_date >= current_date)
                       order by e.group_id, e.start_date) x
                join public.groups g on g.id = x.group_id and g.status = 'active'),
             '[]'::jsonb)
      from public.students s
      join public.tenants t on t.id = s.tenant_id
     where lower(s.email) = lower(v_correo)
       and s.user_id is null
       and s.invite_rejected_at is null
     order by s.created_at;
end;
$$;

create or replace function public.mis_formas_por_elegir()
returns table (
  student_id   uuid,
  grupo_id     uuid,
  grupo        text,
  modo         text,
  desde        date,
  por_clase    numeric,
  por_mes      numeric,
  todo_junto   numeric,
  cuota_desde  date
)
language sql
stable
security definer
set search_path = public
as $$
  select distinct on (e.student_id, g.id)
         e.student_id, g.id, g.name, e.billing_mode, e.start_date,
         g.price_per_session, g.price_per_period, g.price_one_time,
         public.desde_cuando_la_cuota(g.id)
    from public.enrollments e
    join public.students s on s.id = e.student_id
    join public.groups g   on g.id = e.group_id
   where s.user_id = auth.uid()
     and e.status = 'active'
     and g.status = 'active'
     and e.billing_chosen_at is null
     and (e.end_date is null or e.end_date >= current_date)
     and (g.end_date is null or g.end_date >= current_date)
     and num_nonnulls(g.price_per_session, g.price_per_period, g.price_one_time) > 1
   order by e.student_id, g.id, e.start_date;
$$;


-- ----------------------------------------------------------------------------
-- 6. EL RESUMEN
--
-- La vista de la 0045. Cambia una sola cuenta: los alumnos activos.
-- ----------------------------------------------------------------------------
create or replace view public.tenant_month_summary
with (security_invoker = true) as
with meses as (
  select tenant_id, to_char(date, 'YYYY-MM') as mes
    from public.sessions
  union
  select tenant_id, to_char(start_date, 'YYYY-MM')
    from public.enrollments
  union
  select tenant_id, to_char(end_date, 'YYYY-MM')
    from public.enrollments
   where end_date is not null
  union
  select tenant_id, to_char(due_date, 'YYYY-MM')
    from public.charges
   where status = 'active' and due_date is not null
),

-- Las clases. Una clase cancelada no es una clase que no se dio: es una que se
-- suspendió, y el profesor quiere saber cuántas fueron. Van en columnas
-- separadas.
--
-- Y una clase programada para el jueves que viene no está dictada todavía. Sin
-- ese corte, el resumen del mes en curso le contaría al profesor clases que
-- todavía no dio, que es la misma mentira que la 0031 le sacó al alumno con
-- los cargos por vencer.
clases as (
  select
    s.tenant_id,
    to_char(s.date, 'YYYY-MM') as mes,
    count(*) filter (where s.status = 'scheduled' and s.date <= current_date) as dictadas,
    count(*) filter (where s.status = 'cancelled')                            as canceladas
  from public.sessions s
  group by 1, 2
),

-- El presentismo.
--
-- Se cuenta sobre las clases que YA PASARON y no sobre las marcadas: si el
-- profesor no tomó asistencia, esa clase no entra en el cálculo ni como
-- presente ni como ausente. Un espacio donde nadie marca nada muestra "sin
-- datos", que es la verdad, y no un 0% que diría que no fue nadie.
--
-- El justificado no cuenta para ningún lado. No es una falta del alumno ni una
-- asistencia, y meterlo en cualquiera de los dos lados ensucia el número.
asistencia as (
  select
    a.tenant_id,
    to_char(s.date, 'YYYY-MM') as mes,
    count(*) filter (where a.status = 'present') as presentes,
    count(*) filter (where a.status = 'absent')  as ausentes,
    count(*) filter (where a.status = 'excused') as justificados
  from public.attendance a
  join public.sessions s on s.id = a.session_id
  where s.status = 'scheduled' and s.date <= current_date
  group by 1, 2
),

-- La gente.
--
-- `altas` y `bajas` son del mes. `activos_al_cierre` es cuánta gente quedaba
-- inscripta al terminar ese mes — y para el mes en curso, cuánta queda HOY:
-- preguntar por el 31 de un mes que todavía no terminó daría un número del
-- futuro.
gente as (
  select
    m.tenant_id,
    m.mes,
    (select count(*) from public.enrollments e
      where e.tenant_id = m.tenant_id
        and to_char(e.start_date, 'YYYY-MM') = m.mes)                      as altas,
    (select count(*) from public.enrollments e
      where e.tenant_id = m.tenant_id
        and e.end_date is not null
        and to_char(e.end_date, 'YYYY-MM') = m.mes)                        as bajas,
    (select count(distinct e.student_id) from public.enrollments e
      where e.tenant_id = m.tenant_id
        and e.start_date <= least(
              (to_date(m.mes || '-01', 'YYYY-MM-DD') + interval '1 month - 1 day')::date,
              current_date)
        and (e.end_date is null or e.end_date > least(
              (to_date(m.mes || '-01', 'YYYY-MM-DD') + interval '1 month - 1 day')::date,
              current_date))
        -- Y que el grupo siguiera: el que sólo está en uno que terminó no es activo.
        and exists (
          select 1 from public.groups gr
           where gr.id = e.group_id
             and coalesce(least(gr.end_date, gr.ended_on - 1), 'infinity'::date) >= least(
                   (to_date(m.mes || '-01', 'YYYY-MM-DD') + interval '1 month - 1 day')::date,
                   current_date)))                                         as activos_al_cierre
  from meses m
),

-- LA TASA DE COBRO.
--
-- Es el único indicador de salud de verdad que se puede dar, y es el que no se
-- puede leer de ninguna pantalla de hoy. Cobrar $100.000 es una buena o una
-- mala noticia según si lo que venció fueron $110.000 o $200.000, y el total
-- del mes solo nunca dice cuál de las dos.
--
-- Se mide sobre lo que VENCIÓ en el mes, no sobre lo que se facturó: un cargo
-- que vence el mes que viene todavía no es plata que alguien deba. Es la misma
-- frontera de la 0031.
facturado as (
  select
    c.tenant_id,
    to_char(c.due_date, 'YYYY-MM') as mes,
    sum(c.amount) as vencio,
    sum(least(
      coalesce((select sum(a.amount) from public.payment_allocations a
                 where a.charge_id = c.id), 0::numeric),
      c.amount)) as entro
  from public.charges c
  where c.status = 'active' and c.due_date is not null
  group by 1, 2
)

select
  m.tenant_id,
  m.mes,
  coalesce(c.dictadas, 0)       as clases_dictadas,
  coalesce(c.canceladas, 0)     as clases_canceladas,
  coalesce(a.presentes, 0)      as presentes,
  coalesce(a.ausentes, 0)       as ausentes,
  coalesce(a.justificados, 0)   as justificados,
  g.altas,
  g.bajas,
  g.activos_al_cierre,
  coalesce(f.vencio, 0::numeric) as vencio,
  coalesce(f.entro,  0::numeric) as entro
from meses m
left join clases     c on c.tenant_id = m.tenant_id and c.mes = m.mes
left join asistencia a on a.tenant_id = m.tenant_id and a.mes = m.mes
left join gente      g on g.tenant_id = m.tenant_id and g.mes = m.mes
left join facturado  f on f.tenant_id = m.tenant_id and f.mes = m.mes;


-- ----------------------------------------------------------------------------
-- VERIFICACIÓN
--
-- Una fila. Las tres primeras en true, `sin_cuenta_no_puede` en true.
--
-- `cuotas_de_mas` es cuántas cuotas se cobraron de meses en los que la formación ya había
-- terminado. Esta migración no las toca: si no da 0, hay que mirar cuáles son.
-- ----------------------------------------------------------------------------
select has_function_privilege('authenticated', 'public.dejar_de_dar_el_grupo(uuid, date)', 'execute') as se_puede_dejar,
       has_function_privilege('authenticated', 'public.volver_a_dar_el_grupo(uuid)', 'execute')      as se_puede_volver,
       (select bool_and(status = 'active') from public.groups)                                       as todos_siguen,
       not has_function_privilege('anon', 'public.dejar_de_dar_el_grupo(uuid, date)', 'execute')     as sin_cuenta_no_puede,
       (select count(*)
          from public.charges c
          join public.enrollments e on e.id = c.enrollment_id
          join public.groups g      on g.id = e.group_id
         where c.status = 'active'
           and c.period ~ '^[0-9]{4}-[0-9]{2}$'
           and g.end_date is not null
           and to_date(c.period || '-01', 'YYYY-MM-DD') > g.end_date)                                as cuotas_de_mas;
