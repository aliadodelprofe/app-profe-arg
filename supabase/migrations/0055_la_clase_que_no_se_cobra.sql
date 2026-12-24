-- ============================================================================
-- Migración 0055 — La clase que no se cobra
--
-- Al que paga por clase se le crea el cobro de la próxima antes de que pase, para que
-- la pueda pagar por adelantado. Pero después nadie volvía a mirar ese cobro: quedaba
-- igual si el alumno avisaba que no iba, si el profe cancelaba la clase, y si la movía
-- de día seguía con la fecha vieja.
--
-- LA REGLA
--
--   vino, faltó, o no se tomó asistencia    se cobra
--   justificado                             no se cobra
--   clase cancelada                         no se cobra
--
-- Sin asistencia se cobra, a propósito: si hiciera falta el presente, el día que el
-- profe se olvida de tomar lista no cobraría nada.
--
-- Si ya estaba pagada, la plata le queda a favor. Y si se corrige la asistencia, o se
-- reactiva la clase, el cobro vuelve.
--
-- No toca la cuota ni el pago único: esos no son de una clase.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. ACOMODAR LOS COBROS DE UNA CLASE
--
-- Mira cómo está la clase ahora y deja los cobros como corresponde. No le importa qué
-- cambió: por eso sirve igual para ir y para volver, y correrla de nuevo no hace nada.
--
-- Un cobro cancelado vuelve sólo si a esa persona todavía le corresponde pagar esa
-- clase suelta. El que mientras tanto se pasó a la cuota, no.
--
-- "security definer" porque suelta plata imputada. Es de uso interno: la llaman los
-- disparadores de abajo, que corren después de que RLS dejó pasar el cambio.
-- ----------------------------------------------------------------------------
create or replace function public.acomodar_cobros_de_la_clase(
  p_clase_id  uuid,
  p_alumno_id uuid default null       -- vacío, los de todos
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clase   public.sessions;
  v_sacar   uuid[];
  v_vuelven uuid[];
begin
  select * into v_clase from public.sessions where id = p_clase_id;
  if v_clase.id is null then
    return;
  end if;

  select array_agg(c.id) into v_sacar
    from public.charges c
   where c.session_id = p_clase_id
     and (p_alumno_id is null or c.student_id = p_alumno_id)
     and c.status = 'active'
     and (
       v_clase.status <> 'scheduled'
       or exists (
         select 1 from public.attendance a
          where a.session_id = p_clase_id
            and a.student_id = c.student_id
            and a.status = 'excused')
     );

  if v_sacar is not null then
    delete from public.payment_allocations where charge_id = any(v_sacar);
    update public.charges set status = 'cancelled' where id = any(v_sacar);
  end if;

  if v_clase.status = 'scheduled' then
    -- Uno por inscripción, aunque hubiera más de uno cancelado.
    select array_agg(x.id) into v_vuelven
      from (
        select distinct on (c.enrollment_id) c.id
          from public.charges c
          join public.enrollments e on e.id = c.enrollment_id
         where c.session_id = p_clase_id
           and (p_alumno_id is null or c.student_id = p_alumno_id)
           and c.status = 'cancelled'
           and e.billing_mode = 'per_session'
           and (e.start_date is null or e.start_date <= v_clase.date)
           and (e.end_date   is null or e.end_date   >= v_clase.date)
           and not exists (
             select 1 from public.attendance a
              where a.session_id = p_clase_id
                and a.student_id = c.student_id
                and a.status = 'excused')
           and not exists (
             select 1 from public.charges otro
              where otro.session_id = p_clase_id
                and otro.enrollment_id = c.enrollment_id
                and otro.status = 'active')
         order by c.enrollment_id, c.created_at desc
      ) x;

    if v_vuelven is not null then
      update public.charges set status = 'active' where id = any(v_vuelven);
    end if;
  end if;

  -- La plata que quedó suelta va a lo que esa persona deba, y el cobro que volvió se
  -- cubre con lo que tuviera a favor.
  if v_sacar is not null or v_vuelven is not null then
    perform public.asegurar_imputaciones(v_clase.tenant_id);
  end if;
end;
$$;

revoke all on function public.acomodar_cobros_de_la_clase(uuid, uuid) from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 2. CUÁNDO SE ACOMODAN
--
-- En la base y no en la app: la asistencia se marca desde un lugar y la clase se
-- cancela desde otro, y el día que haya un tercero no hay que acordarse de nada.
-- ----------------------------------------------------------------------------
create or replace function public.al_marcar_asistencia()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.acomodar_cobros_de_la_clase(new.session_id, new.student_id);
  return null;
end;
$$;

create or replace function public.al_cambiar_la_clase()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- El cobro sigue a la clase. El nombre se cambia sólo si es el automático.
  if new.date <> old.date then
    update public.charges
       set due_date = new.date,
           concept  = case when concept ~ '^Clase [0-9]{2}/[0-9]{2}/[0-9]{4}$'
                           then 'Clase ' || to_char(new.date, 'DD/MM/YYYY')
                           else concept end
     where session_id = new.id;
  end if;
  if new.status <> old.status then
    perform public.acomodar_cobros_de_la_clase(new.id);
  end if;
  return null;
end;
$$;

revoke all on function public.al_marcar_asistencia() from public, anon, authenticated;
revoke all on function public.al_cambiar_la_clase()  from public, anon, authenticated;

drop trigger if exists al_marcar_asistencia on public.attendance;
create trigger al_marcar_asistencia
  after insert or update of status on public.attendance
  for each row execute function public.al_marcar_asistencia();

drop trigger if exists al_cambiar_la_clase on public.sessions;
create trigger al_cambiar_la_clase
  after update of status, date on public.sessions
  for each row execute function public.al_cambiar_la_clase();


-- ----------------------------------------------------------------------------
-- 3. QUE NO SE VUELVA A CREAR
--
-- asegurar_cargos() crea el cobro de la próxima clase si no lo encuentra. La justificada
-- de hoy no lo tiene, así que lo hubiera creado de nuevo esa misma noche. Es la de la
-- 0054 con ese corte.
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
         -- La que ya avisó que no viene no se cobra: se cobra la que le sigue.
         and not exists (
           select 1 from public.attendance a
            where a.session_id = s.id
              and a.student_id = v_ins.student_id
              and a.status = 'excused'
         )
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
-- 4. NI AL VOLVER DEL PAGO ÚNICO
--
-- La de la 0051. Al pasar de "todo junto" a otra forma vuelven los cobros de las clases
-- que ya se dieron: las justificadas, no.
-- ----------------------------------------------------------------------------
create or replace function public.aplicar_forma_de_pago(
  p_inscripcion_id uuid,
  p_modo           text,
  p_eligio         timestamptz      -- cuándo eligió el alumno, o vacío si no eligió
)
returns date          -- desde cuándo vale
language plpgsql
set search_path = public
as $$
declare
  v_ins    public.enrollments;
  v_grupo  public.groups;
  v_futura record;
  v_precio numeric;
  v_desde  date;
begin
  if p_modo not in ('per_session', 'per_period', 'one_time') then
    raise exception 'Forma de pago desconocida';
  end if;

  select * into v_ins from public.enrollments where id = p_inscripcion_id;
  select * into v_grupo from public.groups where id = v_ins.group_id;

  v_precio := case p_modo
                when 'per_session' then v_grupo.price_per_session
                when 'per_period'  then v_grupo.price_per_period
                else                    v_grupo.price_one_time
              end;
  if v_precio is null then
    raise exception 'Ese grupo no tiene precio para esa forma de pago.';
  end if;

  -- Si había otro tramo esperando el mes que viene, se va: se decide de cero.
  for v_futura in
    select e.id from public.enrollments e
     where e.group_id = v_ins.group_id
       and e.student_id = v_ins.student_id
       and e.status = 'active'
       and e.id <> v_ins.id
       and e.start_date > current_date
  loop
    perform public.soltar_cargos(v_futura.id, null);
    update public.enrollments
       set status = 'ended', end_date = current_date
     where id = v_futura.id;
    update public.enrollments set end_date = null where id = v_ins.id;
  end loop;

  if p_modo = v_ins.billing_mode then
    v_desde := v_ins.start_date;

  elsif p_modo = 'one_time' then
    v_desde := v_ins.start_date;
    perform public.soltar_cargos(v_ins.id, null);
    update public.enrollments set billing_mode = p_modo where id = v_ins.id;

  elsif v_ins.billing_mode = 'one_time' then
    v_desde := v_ins.start_date;
    perform public.soltar_cargos(v_ins.id, null);
    update public.charges c
       set status = 'active'
      from public.sessions s
     where s.id = c.session_id
       and s.status = 'scheduled'
       and c.enrollment_id = v_ins.id
       and c.status = 'cancelled'
       and not exists (
         select 1 from public.attendance a
          where a.session_id = s.id
            and a.student_id = v_ins.student_id
            and a.status = 'excused'
       );
    update public.enrollments set billing_mode = p_modo where id = v_ins.id;

  else
    v_desde := public.desde_cuando_la_cuota(v_ins.group_id);
    perform public.soltar_cargos(v_ins.id, v_desde);

    if v_ins.start_date >= v_desde then
      -- Se anotó este mes y todavía no hubo clases: no hay nada atrás que
      -- conservar, así que cambia y listo.
      update public.enrollments set billing_mode = p_modo where id = v_ins.id;
    else
      -- Dos arreglos seguidos, que es como esta base cuenta un cambio (0017).
      update public.enrollments set end_date = v_desde - 1 where id = v_ins.id;
      insert into public.enrollments
        (tenant_id, group_id, student_id, billing_mode, start_date, status)
      values
        (v_ins.tenant_id, v_ins.group_id, v_ins.student_id, p_modo, v_desde, 'active');
    end if;
  end if;

  -- Si fue el alumno, eligió para todos sus tramos en este grupo.
  if p_eligio is not null then
    update public.enrollments
       set billing_chosen_at = p_eligio
     where group_id = v_ins.group_id
       and student_id = v_ins.student_id
       and billing_chosen_at is null;
  end if;

  -- Que se vea ya, y no mañana después de la tarea de la noche. Y si quedó plata a
  -- favor, que se aplique antes de que aparezca como deuda.
  perform public.asegurar_cargos(v_ins.group_id);
  perform public.asegurar_imputaciones(v_ins.tenant_id);

  return v_desde;
end;
$$;

revoke all on function public.aplicar_forma_de_pago(uuid, text, timestamptz)
  from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 5. LO QUE YA ESTABA MAL
--
-- Los cobros de clases canceladas o justificadas de antes, y los que quedaron con la
-- fecha vieja de una clase que se movió.
-- ----------------------------------------------------------------------------
update public.charges c
   set due_date = s.date,
       concept  = 'Clase ' || to_char(s.date, 'DD/MM/YYYY')
  from public.sessions s
 where s.id = c.session_id
   and c.due_date is distinct from s.date
   and c.concept ~ '^Clase [0-9]{2}/[0-9]{2}/[0-9]{4}$';

do $$
declare v record;
begin
  for v in
    select distinct s.id
      from public.sessions s
      join public.charges c on c.session_id = s.id and c.status = 'active'
     where s.status <> 'scheduled'
        or exists (select 1 from public.attendance a
                    where a.session_id = s.id and a.student_id = c.student_id
                      and a.status = 'excused')
  loop
    perform public.acomodar_cobros_de_la_clase(v.id);
  end loop;
end $$;


-- ----------------------------------------------------------------------------
-- VERIFICACIÓN
--
-- Una fila: `disparadores` en 2, `pieza_cerrada` en true, y las dos últimas en 0.
-- ----------------------------------------------------------------------------
select (select count(*) from pg_trigger
         where tgname in ('al_marcar_asistencia', 'al_cambiar_la_clase') and tgenabled = 'O') as disparadores,
       not has_function_privilege('authenticated', 'public.acomodar_cobros_de_la_clase(uuid, uuid)', 'execute') as pieza_cerrada,
       (select count(*)
          from public.charges c
          join public.sessions s on s.id = c.session_id
         where c.status = 'active'
           and (s.status <> 'scheduled'
                or exists (select 1 from public.attendance a
                            where a.session_id = s.id and a.student_id = c.student_id
                              and a.status = 'excused')))                                     as cobros_que_no_van,
       (select count(*)
          from public.charges c
          join public.sessions s on s.id = c.session_id
         where c.status = 'active' and c.concept ~ '^Clase ' and c.due_date is distinct from s.date) as con_fecha_vieja;
