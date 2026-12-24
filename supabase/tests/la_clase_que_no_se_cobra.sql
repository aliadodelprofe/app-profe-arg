-- ============================================================================
-- PRUEBA DE LA CLASE QUE NO SE COBRA  (migración 0055)
--
-- Los riesgos: que se le cobre a quien avisó o una clase cancelada, que se deje de cobrar
-- por no haber tomado asistencia, que corregir la asistencia cobre dos veces o pierda
-- plata ya pagada, y que alguien de afuera pueda tocar los cobros.
--
-- Arma su propia escuela, y todo corre en una transacción que se DESHACE al final.
--
-- REQUISITOS: aislamiento.sql y aislamiento_alumno.sql ya corridos.
-- AVISO: dispara la alerta de Supabase. Inserta y actualiza; no queda nada.
-- ============================================================================

begin;

select set_config('request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users where email = 'profe2@prueba.com'),
    'role','authenticated')::text, true);
set local role authenticated;

create function pg_temp.cuenta(p_ficha uuid) returns text language sql as $$
  select coalesce((select 'debe ' || saldo::int || ', a favor ' || a_favor::int
                     from public.student_account where student_id = p_ficha), 'sin cuenta')
$$;
create function pg_temp.dice(p_n int, p_es text, p_va text) returns void language sql as $$
  select set_config('prueba.v' || p_n,
    case when p_es = p_va then 'PASA' else 'FALLA - ' || coalesce(p_es, 'nada') end, false)
$$;
create function pg_temp.marca(p_clase uuid, p_ficha uuid, p_estado text) returns void language sql as $$
  insert into public.attendance (tenant_id, session_id, student_id, status)
  select tenant_id, p_clase, p_ficha, p_estado from public.students where id = p_ficha
  on conflict (session_id, student_id) do update set status = excluded.status
$$;

do $$
declare
  v_t uuid; v_g uuid; v_c uuid; v_que uuid; v_a uuid; v_b uuid; v_n int; v_x text;
begin
  perform public.create_tenant('Escuela Que Justifica');
  select id into v_t from public.tenants where name = 'Escuela Que Justifica';
  insert into public.groups (tenant_id, name, format, price_per_session, price_per_period, price_one_time)
  values (v_t, 'Por clase', 'regular', 8000, 28000, 90000) returning id into v_g;
  insert into public.sessions (tenant_id, group_id, date, start_time)
  values (v_t, v_g, current_date, '19:00') returning id into v_c;
  insert into public.sessions (tenant_id, group_id, date, start_time)
  values (v_t, v_g, current_date + 7, '19:00') returning id into v_que;
  insert into public.students (tenant_id, full_name, email)
  values (v_t, 'Por Clase', 'pc@prueba.com') returning id into v_a;
  insert into public.students (tenant_id, full_name, email)
  values (v_t, 'Por Mes', 'pm@prueba.com') returning id into v_b;
  insert into public.enrollments (tenant_id, group_id, student_id, billing_mode, start_date, status)
  values (v_t, v_g, v_a, 'per_session', current_date - 30, 'active'),
         (v_t, v_g, v_b, 'per_period',  current_date - 30, 'active');
  perform public.asegurar_cargos(v_g);

  -- 1. Sin tomar asistencia, se cobra
  perform pg_temp.dice(1, pg_temp.cuenta(v_a), 'debe 8000, a favor 0');

  -- 2. Vino: se cobra
  perform pg_temp.marca(v_c, v_a, 'present');
  perform pg_temp.dice(2, pg_temp.cuenta(v_a), 'debe 8000, a favor 0');

  -- 3. Falto sin avisar: se cobra
  perform pg_temp.marca(v_c, v_a, 'absent');
  perform pg_temp.dice(3, pg_temp.cuenta(v_a), 'debe 8000, a favor 0');

  -- 4. Justificado: no se cobra
  perform pg_temp.marca(v_c, v_a, 'excused');
  perform pg_temp.dice(4, pg_temp.cuenta(v_a), 'sin cuenta');

  -- 5. Y no se crea de nuevo: se cobra la que sigue
  perform public.asegurar_cargos(v_g);
  select string_agg((s.date - current_date)::text, ',') into v_x
    from public.charges c join public.sessions s on s.id = c.session_id
   where c.student_id = v_a and c.status = 'active';
  perform pg_temp.dice(5, v_x, '7');

  -- 6. Corregir la asistencia trae el cobro, uno solo
  perform pg_temp.marca(v_c, v_a, 'present');
  perform public.asegurar_cargos(v_g);
  select count(*) into v_n from public.charges where session_id = v_c and status = 'active';
  perform pg_temp.dice(6, pg_temp.cuenta(v_a) || ', ' || v_n, 'debe 8000, a favor 0, 1');

  -- 7. Pagada y justificada: queda para la que sigue
  perform public.anotar_pago(v_a, 8000, current_date, 'cash');
  perform pg_temp.marca(v_c, v_a, 'excused');
  select sum(x.amount)::int into v_n
    from public.payment_allocations x join public.charges c on c.id = x.charge_id
   where c.session_id = v_que and c.status = 'active';
  perform pg_temp.dice(7, pg_temp.cuenta(v_a) || ', la que sigue ' || v_n, 'debe 0, a favor 0, la que sigue 8000');

  -- 8. Cancelada y pagada: le queda a favor
  update public.sessions set status = 'cancelled' where id = v_que;
  perform pg_temp.dice(8, pg_temp.cuenta(v_a), 'debe 0, a favor 8000');

  -- 9. Reactivarla la vuelve a cubrir, sin deuda
  update public.sessions set status = 'scheduled' where id = v_que;
  select sum(x.amount)::int into v_n
    from public.payment_allocations x join public.charges c on c.id = x.charge_id
   where c.session_id = v_que and c.status = 'active';
  perform pg_temp.dice(9, pg_temp.cuenta(v_a) || ', cubierta ' || v_n, 'debe 0, a favor 0, cubierta 8000');

  -- 10. Mover la clase mueve su cobro
  update public.sessions set date = current_date + 9 where id = v_que;
  select concept || ' ' || (due_date - current_date) into v_x
    from public.charges where session_id = v_que and status = 'active';
  perform pg_temp.dice(10, v_x, 'Clase ' || to_char(current_date + 9, 'DD/MM/YYYY') || ' 9');

  -- 11. Justificar o cancelar no toca la cuota
  select pg_temp.cuenta(v_b) into v_x;
  perform pg_temp.marca(v_c, v_b, 'excused');
  perform pg_temp.dice(11, v_x || ' / ' || pg_temp.cuenta(v_b), 'debe 28000, a favor 0 / debe 28000, a favor 0');

  -- 12. Si se paso a la cuota, el cobro de la clase no vuelve
  update public.enrollments set billing_mode = 'per_period' where student_id = v_a;
  perform pg_temp.marca(v_c, v_a, 'present');
  select count(*) into v_n from public.charges where session_id = v_c and status = 'active';
  perform pg_temp.dice(12, v_n::text, '0');

  -- 13. Volver del pago único no trae la justificada. Es una función de adentro: se llama
  -- desde poner_forma_de_pago().
  update public.enrollments set billing_mode = 'per_session' where student_id = v_a;
  perform pg_temp.marca(v_c, v_a, 'excused');
  perform public.poner_forma_de_pago(v_g, v_a, 'one_time');
  perform public.poner_forma_de_pago(v_g, v_a, 'per_session');
  select count(*) into v_n from public.charges
   where session_id = v_c and student_id = v_a and status = 'active';
  perform pg_temp.dice(13, v_n::text, '0');

  perform set_config('prueba.clase', v_c::text, false);
end $$;

-- 14 y 15. Desde afuera.
reset role;
select set_config('request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users where email = 'profe1@prueba.com'),
    'role','authenticated')::text, true);
set local role authenticated;

do $$
declare v_n int;
begin
  begin
    perform public.acomodar_cobros_de_la_clase(current_setting('prueba.clase')::uuid);
    perform set_config('prueba.v14', 'FALLA - la pudo llamar', false);
  exception when insufficient_privilege then
    perform set_config('prueba.v14', 'PASA', false);
  end;
  update public.sessions set status = 'cancelled' where id = current_setting('prueba.clase')::uuid;
  get diagnostics v_n = row_count;
  perform set_config('prueba.v15', case when v_n = 0 then 'PASA' else 'FALLA' end, false);
end $$;

select 'Sin tomar asistencia, se cobra' as prueba,
       coalesce(current_setting('prueba.v1', true), 'NO SE EJECUTO') as resultado
union all
select 'Vino: se cobra',
       coalesce(current_setting('prueba.v2', true), 'NO SE EJECUTO')
union all
select 'Falto sin avisar: se cobra',
       coalesce(current_setting('prueba.v3', true), 'NO SE EJECUTO')
union all
select 'Justificado: no se cobra',
       coalesce(current_setting('prueba.v4', true), 'NO SE EJECUTO')
union all
select 'Y no se crea de nuevo: se cobra la que sigue',
       coalesce(current_setting('prueba.v5', true), 'NO SE EJECUTO')
union all
select 'Corregir la asistencia trae el cobro, uno solo',
       coalesce(current_setting('prueba.v6', true), 'NO SE EJECUTO')
union all
select 'Pagada y justificada: queda para la que sigue',
       coalesce(current_setting('prueba.v7', true), 'NO SE EJECUTO')
union all
select 'Cancelada y pagada: le queda a favor',
       coalesce(current_setting('prueba.v8', true), 'NO SE EJECUTO')
union all
select 'Reactivarla la vuelve a cubrir, sin deuda',
       coalesce(current_setting('prueba.v9', true), 'NO SE EJECUTO')
union all
select 'Mover la clase mueve su cobro',
       coalesce(current_setting('prueba.v10', true), 'NO SE EJECUTO')
union all
select 'Justificar o cancelar no toca la cuota',
       coalesce(current_setting('prueba.v11', true), 'NO SE EJECUTO')
union all
select 'Si se paso a la cuota, el cobro de la clase no vuelve',
       coalesce(current_setting('prueba.v12', true), 'NO SE EJECUTO')
union all
select 'Volver del pago unico no trae la justificada',
       coalesce(current_setting('prueba.v13', true), 'NO SE EJECUTO')
union all
select 'La pieza de adentro no se llama de afuera',
       coalesce(current_setting('prueba.v14', true), 'NO SE EJECUTO')
union all
select 'Otro profe no cancela la clase',
       coalesce(current_setting('prueba.v15', true), 'NO SE EJECUTO');

rollback;
