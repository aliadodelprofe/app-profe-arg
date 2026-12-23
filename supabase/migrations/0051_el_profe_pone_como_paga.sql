-- ============================================================================
-- Migración 0051 — El profe pone cómo paga el que todavía no entró
--
-- Desde la 0050 la forma de pago la elige el alumno al aceptar, y hasta entonces
-- corre por clase. Pero hay alumnos que no van a entrar nunca a la app y arreglan
-- con su profe pagar el mes, o el taller entero. Esos quedaban por clase para
-- siempre, con una deuda que no es la que acordaron.
--
-- Ahora el profesor la puede poner por él, SÓLO MIENTRAS NO HAYA ACEPTADO. El día
-- que entra se le pregunta igual y manda lo que elija: esto no es una elección del
-- alumno, es lo que corre mientras tanto. Por eso billing_chosen_at sigue vacío.
--
-- QUÉ HACE
--   1. saca a una pieza aparte lo que pasa al cambiar de forma antes de haber elegido
--   2. la función con la que el alumno elige pasa a usarla
--   3. la función nueva, para el profesor
--   4. la lista de invitaciones mira el tramo que corre, y no uno que ya terminó
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. EL CAMBIO EN SÍ
--
-- Es lo que hacía elegir_forma_de_pago() por dentro, con las mismas reglas: la
-- cuota no cobra clases que ya pasaron, y lo que ya se pagó no se pierde.
--
-- Se agrega un caso que antes no podía darse: volver de "todo junto" a "por clase".
-- El precio entero se suelta, y vuelven los cobros de las clases que había
-- reemplazado. Sin eso, un toque equivocado del profesor le borraba al alumno las
-- clases que ya debía.
--
-- De uso interno: no comprueba de quién es la inscripción. Eso lo hacen las dos
-- funciones que la llaman, cada una a su manera.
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
       and c.status = 'cancelled';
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
-- 2. EL ALUMNO ELIGE
--
-- Igual que en la 0050: una sola vez por grupo, y sólo sobre lo suyo. Cambia cuál
-- inscripción mira: la que corre HOY. Con dos tramos seguidos, el primero ya
-- terminado, agarraba el que había terminado.
-- ----------------------------------------------------------------------------
create or replace function public.elegir_forma_de_pago(
  p_grupo_id uuid,
  p_modo     text
)
returns date
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  -- `for update`: dos toques seguidos al botón no pueden entrar los dos.
  select e.id into v_id
    from public.enrollments e
    join public.students s on s.id = e.student_id
   where e.group_id = p_grupo_id
     and s.user_id = auth.uid()
     and e.status = 'active'
     and e.billing_chosen_at is null
     and (e.end_date is null or e.end_date >= current_date)
   order by e.start_date
   limit 1
     for update of e;

  if v_id is null then
    raise exception 'En ese grupo no hay nada para elegir';
  end if;

  return public.aplicar_forma_de_pago(v_id, p_modo, now());
end;
$$;

revoke all on function public.elegir_forma_de_pago(uuid, text) from public, anon;
grant execute on function public.elegir_forma_de_pago(uuid, text) to authenticated;


-- ----------------------------------------------------------------------------
-- 3. EL PROFE LA PONE POR ÉL
--
-- "security definer" porque usa piezas que nadie puede llamar de afuera. Por eso
-- mismo comprueba a mano las dos cosas que importan: que el alumno sea de un
-- espacio suyo, y que todavía no haya entrado. Una vez que entró, decide él.
-- ----------------------------------------------------------------------------
create or replace function public.poner_forma_de_pago(
  p_grupo_id   uuid,
  p_student_id uuid,
  p_modo       text
)
returns date
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ficha public.students;
  v_id    uuid;
begin
  -- Con candado sobre la ficha: si justo está aceptando, una de las dos espera.
  select * into v_ficha from public.students where id = p_student_id for update;

  if v_ficha.id is null
     or v_ficha.tenant_id not in (select public.my_tenant_ids()) then
    raise exception 'Esa ficha no es de un espacio tuyo' using errcode = '42501';
  end if;
  if v_ficha.user_id is not null then
    raise exception 'Ya aceptó la invitación: ahora cómo paga lo elige desde su app.';
  end if;

  select e.id into v_id
    from public.enrollments e
   where e.group_id = p_grupo_id
     and e.student_id = p_student_id
     and e.status = 'active'
     and (e.end_date is null or e.end_date >= current_date)
   order by e.start_date
   limit 1
     for update;

  if v_id is null then
    raise exception 'No está anotado en ese grupo';
  end if;

  return public.aplicar_forma_de_pago(v_id, p_modo, null);
end;
$$;

revoke all on function public.poner_forma_de_pago(uuid, uuid, text) from public, anon;
grant execute on function public.poner_forma_de_pago(uuid, uuid, text) to authenticated;


-- ----------------------------------------------------------------------------
-- 4. LA LISTA DE INVITACIONES
--
-- La de la 0050, con una línea más: los tramos que ya terminaron no cuentan.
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
               where e.student_id = s.id and e.status = 'active'),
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
                join public.groups g on g.id = x.group_id),
             '[]'::jsonb)
      from public.students s
      join public.tenants t on t.id = s.tenant_id
     where lower(s.email) = lower(v_correo)
       and s.user_id is null
       and s.invite_rejected_at is null
     order by s.created_at;
end;
$$;

revoke all on function public.invitaciones_pendientes() from public;
grant execute on function public.invitaciones_pendientes() to authenticated;


-- ----------------------------------------------------------------------------
-- VERIFICACIÓN
--
-- Una fila. `el_profe_puede` y `el_alumno_puede` tienen que decir true;
-- `pieza_abierta` tiene que decir false.
-- ----------------------------------------------------------------------------
select has_function_privilege('authenticated', 'public.poner_forma_de_pago(uuid, uuid, text)', 'execute') as el_profe_puede,
       has_function_privilege('authenticated', 'public.elegir_forma_de_pago(uuid, text)', 'execute')      as el_alumno_puede,
       has_function_privilege('authenticated', 'public.aplicar_forma_de_pago(uuid, text, timestamptz)', 'execute') as pieza_abierta;
