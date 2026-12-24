-- ============================================================================
-- PRUEBA DE PAUSAR A UN ALUMNO  (migración 0056)
--
-- Los riesgos: que en pausa siga sumando deuda, que se le borre lo que ya debía, que al
-- volver se le cobren las clases que se perdió, y que el alumno se saque la pausa solo.
--
-- Arma su propia escuela, y todo corre en una transacción que se DESHACE al final.
--
-- REQUISITOS: aislamiento.sql y aislamiento_alumno.sql ya corridos.
-- AVISO: dispara la alerta de Supabase. Inserta y actualiza; no queda nada.
-- ============================================================================

begin;

select set_config('prueba.alumno1',
  (select id::text from auth.users where email = 'alumno1@prueba.com'), false);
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

do $$
declare
  v_t uuid; v_g uuid; v_m uuid; v_hoy uuid; v_que uuid; v_medio uuid; v_a uuid; v_b uuid; v_n int; v_x text;
begin
  perform public.create_tenant('Escuela Que Pausa');
  select id into v_t from public.tenants where name = 'Escuela Que Pausa';
  insert into public.groups (tenant_id, name, format, price_per_session)
  values (v_t, 'Por clase', 'regular', 8000) returning id into v_g;
  insert into public.groups (tenant_id, name, format, price_per_period)
  values (v_t, 'Por mes', 'regular', 28000) returning id into v_m;
  -- La de hoy ya empezó: es a las cero, en la hora de la base.
  insert into public.sessions (tenant_id, group_id, date, start_time, recap)
  values (v_t, v_g, (now() at time zone 'UTC')::date, '00:00', 'Lo que vimos') returning id into v_hoy;
  insert into public.students (tenant_id, full_name, email)
  values (v_t, 'La Que Se Pausa', 'alumno1@prueba.com') returning id into v_a;
  insert into public.students (tenant_id, full_name, email)
  values (v_t, 'El Que Sigue', 'sigue@prueba.com') returning id into v_b;
  insert into public.enrollments (tenant_id, group_id, student_id, billing_mode, start_date, status)
  values (v_t, v_g, v_a, 'per_session', current_date - 30, 'active'),
         (v_t, v_g, v_b, 'per_session', current_date - 30, 'active');
  perform public.asegurar_cargos(v_g);

  -- La próxima, con su cobro.
  update public.sessions set date = current_date - 1 where id = v_hoy;
  insert into public.sessions (tenant_id, group_id, date, start_time)
  values (v_t, v_g, current_date + 3, '19:00') returning id into v_que;
  perform public.asegurar_cargos(v_g);
  update public.sessions set date = current_date where id = v_hoy;

  -- 1. Se va el cobro de la que viene, y lo que debe queda
  perform public.pausar_alumno(v_a, 'UTC');
  select count(*) into v_n from public.charges where student_id = v_a and status = 'active';
  perform pg_temp.dice(1, pg_temp.cuenta(v_a) || ', cobros ' || v_n, 'debe 8000, a favor 0, cobros 1');

  -- 2. En pausa no se le crea nada, ni la cuota
  insert into public.enrollments (tenant_id, group_id, student_id, billing_mode, start_date, status)
  values (v_t, v_m, v_a, 'per_period', current_date - 30, 'active');
  perform public.asegurar_cargos(v_g);
  perform public.asegurar_cargos(v_m);
  select count(*) into v_n from public.charges where student_id = v_a and status = 'active';
  perform pg_temp.dice(2, v_n::text, '1');

  -- 3. A los demas se les sigue cobrando
  select count(*) into v_n from public.charges where student_id = v_b and status = 'active';
  perform pg_temp.dice(3, v_n::text, '2');

  -- 4. Sigue anotado en sus grupos
  select count(*) into v_n from public.enrollments where student_id = v_a and status = 'active';
  perform pg_temp.dice(4, v_n::text, '2');

  -- 5. Lo que paga en pausa baja la deuda, y lo demas queda a favor
  perform public.anotar_pago(v_a, 10000, current_date, 'cash');
  perform pg_temp.dice(5, pg_temp.cuenta(v_a), 'debe 0, a favor 2000');

  -- 6. Al reanudar se cobra la que viene y la cuota, una vez
  -- Hace tres días que está en pausa, y hoy hubo una clase.
  update public.students set paused_at = now() - interval '3 days' where id = v_a;
  update public.sessions set date = current_date - 7 where id = v_hoy;
  insert into public.sessions (tenant_id, group_id, date, start_time)
  values (v_t, v_g, (now() at time zone 'UTC')::date, '00:00') returning id into v_medio;
  perform public.reanudar_alumno(v_a, 'UTC');
  perform public.asegurar_cargos(v_g);
  perform public.asegurar_cargos(v_m);
  select string_agg(coalesce(c.period, (s.date - current_date)::text), ' y ' order by c.amount) into v_x
    from public.charges c left join public.sessions s on s.id = c.session_id
   where c.student_id = v_a and c.status = 'active' and c.session_id is distinct from v_hoy;
  perform pg_temp.dice(6, v_x, '3 y ' || to_char(current_date, 'YYYY-MM'));

  -- 7. La clase que hubo en la pausa queda justificada
  perform pg_temp.dice(7, (select status from public.attendance where session_id = v_medio and student_id = v_a), 'excused');

  -- 8. Lo cancelado por la pausa no vuelve solo
  update public.sessions set status = 'cancelled' where id = v_que;
  update public.sessions set status = 'scheduled' where id = v_que;
  select count(*) into v_n from public.charges
   where student_id = v_a and status = 'active' and concept = 'Clase ' || to_char(current_date + 3, 'DD/MM/YYYY');
  perform pg_temp.dice(8, v_n::text, '1');

  -- 9. Dos pausas seguidas son una
  perform public.pausar_alumno(v_a, 'UTC');
  select paused_at::text into v_x from public.students where id = v_a;
  perform public.pausar_alumno(v_a, 'UTC');
  perform pg_temp.dice(9, (select paused_at::text from public.students where id = v_a), v_x);

  -- 10. El que deja la escuela no queda en pausa
  perform public.pausar_alumno(v_b, 'UTC');
  perform public.dejar_la_escuela(v_b);
  perform pg_temp.dice(10, (select coalesce(paused_at::text, 'no') from public.students where id = v_b), 'no');

  -- 11. Y al que se fue no se lo pausa
  begin
    perform public.pausar_alumno(v_b, 'UTC');
    perform set_config('prueba.v11', 'FALLA - lo pauso', false);
  exception when others then
    perform set_config('prueba.v11', 'PASA', false);
  end;

  perform set_config('prueba.ficha', v_a::text, false);
  perform set_config('prueba.clase', v_hoy::text, false);
end $$;

reset role;
update public.students set user_id = current_setting('prueba.alumno1')::uuid
 where id = current_setting('prueba.ficha')::uuid;
select set_config('request.jwt.claims',
  json_build_object('sub', current_setting('prueba.alumno1'), 'role','authenticated')::text, true);
set local role authenticated;

-- 12 a 14. El alumno.
do $$
declare v_f uuid := current_setting('prueba.ficha')::uuid; v_n int := 0;
begin
  perform set_config('prueba.v12',
    case when exists (select 1 from public.sessions
                       where id = current_setting('prueba.clase')::uuid and recap = 'Lo que vimos')
          and exists (select 1 from public.students where id = v_f and paused_at is not null)
         then 'PASA' else 'FALLA' end, false);

  begin
    insert into public.payments (tenant_id, student_id, amount, method, status)
    select tenant_id, v_f, 5000, 'transfer', 'declared' from public.students where id = v_f;
    perform set_config('prueba.v13', 'PASA', false);
  exception when others then
    perform set_config('prueba.v13', 'FALLA - ' || sqlerrm, false);
  end;

  begin perform public.reanudar_alumno(v_f, 'UTC'); v_n := v_n + 1;
  exception when insufficient_privilege then null; end;
  begin update public.students set paused_at = null where id = v_f;
  exception when insufficient_privilege then null; end;
  perform set_config('prueba.v14',
    case when v_n = 0 and exists (select 1 from public.students where id = v_f and paused_at is not null)
         then 'PASA' else 'FALLA - se la saco' end, false);
end $$;

-- 15. Otro profesor.
reset role;
select set_config('request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users where email = 'profe1@prueba.com'),
    'role','authenticated')::text, true);
set local role authenticated;

do $$
declare v_f uuid := current_setting('prueba.ficha')::uuid; v_n int := 0;
begin
  begin perform public.pausar_alumno(v_f, 'UTC'); v_n := v_n + 1;
  exception when insufficient_privilege then null; end;
  begin perform public.reanudar_alumno(v_f, 'UTC'); v_n := v_n + 1;
  exception when insufficient_privilege then null; end;
  perform set_config('prueba.v15',
    case when v_n = 0 then 'PASA' else 'FALLA - pudo ' || v_n || ' de 2' end, false);
end $$;

select 'Se va el cobro de la que viene, y lo que debe queda' as prueba,
       coalesce(current_setting('prueba.v1', true), 'NO SE EJECUTO') as resultado
union all
select 'En pausa no se le crea nada, ni la cuota',
       coalesce(current_setting('prueba.v2', true), 'NO SE EJECUTO')
union all
select 'A los demas se les sigue cobrando',
       coalesce(current_setting('prueba.v3', true), 'NO SE EJECUTO')
union all
select 'Sigue anotado en sus grupos',
       coalesce(current_setting('prueba.v4', true), 'NO SE EJECUTO')
union all
select 'Lo que paga en pausa baja la deuda, y lo demas queda a favor',
       coalesce(current_setting('prueba.v5', true), 'NO SE EJECUTO')
union all
select 'Al reanudar se cobra la que viene y la cuota, una vez',
       coalesce(current_setting('prueba.v6', true), 'NO SE EJECUTO')
union all
select 'La clase que hubo en la pausa queda justificada',
       coalesce(current_setting('prueba.v7', true), 'NO SE EJECUTO')
union all
select 'Lo cancelado por la pausa no vuelve solo',
       coalesce(current_setting('prueba.v8', true), 'NO SE EJECUTO')
union all
select 'Dos pausas seguidas son una',
       coalesce(current_setting('prueba.v9', true), 'NO SE EJECUTO')
union all
select 'El que deja la escuela no queda en pausa',
       coalesce(current_setting('prueba.v10', true), 'NO SE EJECUTO')
union all
select 'Y al que se fue no se lo pausa',
       coalesce(current_setting('prueba.v11', true), 'NO SE EJECUTO')
union all
select 'El alumno conserva lo que vio y sabe que esta en pausa',
       coalesce(current_setting('prueba.v12', true), 'NO SE EJECUTO')
union all
select 'Y puede avisar un pago',
       coalesce(current_setting('prueba.v13', true), 'NO SE EJECUTO')
union all
select 'El alumno NO se saca la pausa',
       coalesce(current_setting('prueba.v14', true), 'NO SE EJECUTO')
union all
select 'Otro profe NO lo pausa ni lo reanuda',
       coalesce(current_setting('prueba.v15', true), 'NO SE EJECUTO');

rollback;
