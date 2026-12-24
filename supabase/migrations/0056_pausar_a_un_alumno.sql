-- ============================================================================
-- Migración 0056 — Pausar a un alumno
--
-- Un alumno que debe puede seguir viniendo: la app no lo impide, porque la persona está
-- parada en la sala. Pero si el profe habla con él y quedan en que vuelva cuando se ponga
-- al día, no había dónde decirlo. Seguía sumando deuda por clases a las que no iba, o
-- había que darlo de baja, y entonces perdía su lugar y lo que había visto.
--
-- MIENTRAS ESTÁ EN PAUSA
--
--   no se le cobra nada nuevo    ni la próxima clase ni la cuota del mes que viene
--   lo que debe                  lo sigue debiendo, y lo puede pagar
--   sus grupos                   sigue anotado en todos: conserva el lugar y lo que vio
--
-- Es de la ESCUELA y no de un grupo: la deuda es con el profe. Para un grupo solo está
-- la baja. Y la decide siempre el profe: nada pausa a nadie por deber.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. DESDE CUÁNDO
--
-- Aparte de `status`, que dice si es de la escuela o la dejó: el que está en pausa sigue
-- siendo. Con hora y no sólo el día, porque la clase de esa mañana ya se dio.
--
-- El alumno la puede leer, que es su ficha, y no la puede cambiar: sobre `students` no
-- tiene ninguna política para escribir (0023).
-- ----------------------------------------------------------------------------
alter table public.students add column if not exists paused_at timestamptz;

comment on column public.students.paused_at is
  'Desde cuándo está en pausa (0056). Vacío, no lo está. Mientras dure no se le cobra nada nuevo.';


-- ----------------------------------------------------------------------------
-- 2. PAUSAR
--
-- El cobro de la próxima clase ya está creado: se cancela, y si estaba pago la plata va a
-- lo que deba o le queda a favor. Son los de las clases que TODAVÍA NO EMPEZARON. Para
-- saberlo hace falta la zona horaria, que la manda la app: la hora de la clase es la de
-- acá, y la base vive en la de Londres.
--
-- A esos cobros se les saca además la clase. Si no, al cancelar y reactivar esa clase
-- después de la pausa, acomodar_cobros_de_la_clase() los traería de vuelta.
-- ----------------------------------------------------------------------------
create or replace function public.pausar_alumno(p_alumno uuid, p_zona text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ficha  public.students;
  v_cobros uuid[];
begin
  select * into v_ficha from public.students
   where id = p_alumno
     and tenant_id in (select public.my_tenant_ids())
     for update;
  if v_ficha.id is null then
    raise exception 'Esa ficha no existe, o no es de un espacio tuyo' using errcode = '42501';
  end if;
  if v_ficha.status <> 'active' then
    raise exception 'Ya no es alumno de la escuela: no hay nada que pausar';
  end if;
  if v_ficha.paused_at is not null then
    return;
  end if;

  update public.students set paused_at = now() where id = p_alumno;

  select array_agg(c.id) into v_cobros
    from public.charges c
    join public.sessions s on s.id = c.session_id
   where c.student_id = p_alumno
     and (s.date + coalesce(s.start_time, time '00:00')) at time zone p_zona > now();

  if v_cobros is not null then
    delete from public.payment_allocations where charge_id = any(v_cobros);
    update public.charges
       set status = 'cancelled', session_id = null
     where id = any(v_cobros);
    perform public.asegurar_imputaciones(v_ficha.tenant_id);
  end if;
end;
$$;

revoke all on function public.pausar_alumno(uuid, text) from public, anon;
grant execute on function public.pausar_alumno(uuid, text) to authenticated;


-- ----------------------------------------------------------------------------
-- 3. REANUDAR
--
-- Vuelve a correr todo en ese momento y no a la noche: el profe lo reanuda porque lo
-- tiene adelante.
--
-- Las clases que hubo mientras tanto quedan justificadas, que es lo que fueron: no se le
-- cobran y no le bajan la asistencia. Hace falta marcarlo por la de HOY: si se lo reanuda
-- a la noche, para asegurar_cargos() la clase de las siete todavía es la próxima.
-- ----------------------------------------------------------------------------
create or replace function public.reanudar_alumno(p_alumno uuid, p_zona text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ficha public.students;
  v_grupo uuid;
begin
  select * into v_ficha from public.students
   where id = p_alumno
     and tenant_id in (select public.my_tenant_ids())
     for update;
  if v_ficha.id is null then
    raise exception 'Esa ficha no existe, o no es de un espacio tuyo' using errcode = '42501';
  end if;
  if v_ficha.paused_at is null then
    return;
  end if;

  insert into public.attendance (tenant_id, session_id, student_id, status)
  select distinct s.tenant_id, s.id, p_alumno, 'excused'
    from public.enrollments e
    join public.sessions s on s.group_id = e.group_id
   where e.student_id = p_alumno
     and e.status = 'active'
     and (e.start_date is null or s.date >= e.start_date)
     and s.status = 'scheduled'
     and (s.date + coalesce(s.start_time, time '00:00')) at time zone p_zona >  v_ficha.paused_at
     and (s.date + coalesce(s.start_time, time '00:00')) at time zone p_zona <= now()
  on conflict (session_id, student_id) do nothing;

  update public.students set paused_at = null where id = p_alumno;

  for v_grupo in
    select distinct e.group_id from public.enrollments e
     where e.student_id = p_alumno and e.status = 'active'
  loop
    perform public.asegurar_cargos(v_grupo);
  end loop;
  perform public.asegurar_imputaciones(v_ficha.tenant_id);
end;
$$;

revoke all on function public.reanudar_alumno(uuid, text) from public, anon;
grant execute on function public.reanudar_alumno(uuid, text) to authenticated;


-- ----------------------------------------------------------------------------
-- 4. NO SE LE COBRA NADA NUEVO
--
-- La de la 0055, sin los que están en pausa.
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
       -- Al que está en pausa no se le cobra nada nuevo.
       and not exists (
         select 1 from public.students st
          where st.id = e.student_id and st.paused_at is not null
       )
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
-- 5. EL QUE DEJA LA ESCUELA NO QUEDA EN PAUSA
--
-- La de la 0040 con un renglón más. Si no, el que vuelve un año después volvería en
-- pausa, y no se le cobraría sin que nadie sepa por qué.
-- ----------------------------------------------------------------------------
create or replace function public.dejar_la_escuela(p_alumno uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant uuid;
  v_cerradas int;
begin
  select tenant_id into v_tenant from public.students where id = p_alumno;
  if v_tenant is null then
    raise exception 'Esa ficha no existe';
  end if;
  if v_tenant not in (select public.my_tenant_ids()) then
    raise exception 'Esa ficha no es de un espacio tuyo' using errcode = '42501';
  end if;

  update public.enrollments
     set status = 'ended',
         end_date = least(coalesce(end_date, current_date), current_date)
   where student_id = p_alumno
     and status = 'active';
  get diagnostics v_cerradas = row_count;

  update public.students
     set status = 'inactive',
         paused_at = null
   where id = p_alumno;

  return v_cerradas;
end;
$$;


-- ----------------------------------------------------------------------------
-- VERIFICACIÓN
--
-- Una fila: las cuatro primeras en true, `en_pausa` en 0. `conoce_la_zona` es porque los
-- navegadores mandan Buenos Aires con el nombre viejo o con el nuevo, según cuál sea.
-- ----------------------------------------------------------------------------
select has_function_privilege('authenticated', 'public.pausar_alumno(uuid, text)', 'execute') as se_puede_pausar,
       has_function_privilege('authenticated', 'public.reanudar_alumno(uuid, text)', 'execute')     as se_puede_reanudar,
       not has_function_privilege('anon', 'public.pausar_alumno(uuid, text)', 'execute')      as sin_cuenta_no_puede,
       (select count(*) from pg_timezone_names
         where name in ('America/Buenos_Aires', 'America/Argentina/Buenos_Aires')) = 2        as conoce_la_zona,
       (select count(*) from public.students where paused_at is not null)                     as en_pausa;
