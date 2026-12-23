-- ============================================================================
-- PRUEBA DE poner_forma_de_pago  (migración 0051)
--
-- El profesor pone cómo paga un alumno que todavía no entró. Los riesgos: que lo
-- pueda seguir haciendo después de que el alumno aceptó, que lo haga con el alumno
-- de otro, que un toque equivocado le borre una deuda, y que al entrar el alumno ya
-- no pueda elegir.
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

-- Dos cosas que se preguntan muchas veces, dichas una sola. Son temporales: viven
-- en esta sesión y se van con el rollback.
create function pg_temp.debe(p_ficha uuid, p_grupo uuid) returns text language sql as $$
  select coalesce(string_agg(c.amount::int || coalesce(' ' || c.period, ''), ', '
                             order by c.amount, c.due_date), 'nada')
    from public.charges c join public.enrollments e on e.id = c.enrollment_id
   where e.group_id = p_grupo and c.student_id = p_ficha and c.status = 'active'
$$;

do $$
declare
  v_t uuid; v_a uuid; v_b uuid; v_c uuid; v_f uuid; v_ins uuid;
  v_mes text := to_char(current_date, 'YYYY-MM');
  v_que_sigue date := (date_trunc('month', current_date) + interval '1 month')::date;
  v_n int;
begin
  perform public.create_tenant('Escuela Que Pone');
  select id into v_t from public.tenants where name = 'Escuela Que Pone';

  insert into public.groups (tenant_id, name, format, price_per_session, price_per_period)
  values (v_t, 'Sin empezar', 'regular', 10000, 36000) returning id into v_a;
  insert into public.groups (tenant_id, name, format, price_per_session, price_per_period)
  values (v_t, 'Empezado', 'regular', 10000, 36000) returning id into v_b;
  insert into public.groups (tenant_id, name, format, price_per_session, price_one_time)
  values (v_t, 'Taller', 'cycle', 10000, 50000) returning id into v_c;
  insert into public.sessions (tenant_id, group_id, date) values
    (v_t, v_a, current_date), (v_t, v_b, current_date - 1), (v_t, v_b, current_date),
    (v_t, v_c, current_date - 1), (v_t, v_c, current_date);

  insert into public.students (tenant_id, full_name, email)
  values (v_t, 'alumno1@prueba.com', 'alumno1@prueba.com') returning id into v_f;
  insert into public.enrollments (tenant_id, group_id, student_id, billing_mode, start_date)
  values (v_t, v_a, v_f, 'per_session', current_date),
         (v_t, v_b, v_f, 'per_session', current_date - 1);
  insert into public.enrollments (tenant_id, group_id, student_id, billing_mode, start_date)
  values (v_t, v_c, v_f, 'per_session', current_date - 1) returning id into v_ins;

  -- En el taller ya debe la clase de ayer.
  insert into public.charges (tenant_id, enrollment_id, student_id, session_id, concept, amount, due_date)
  select v_t, v_ins, v_f, s.id, 'Clase de ayer', 10000, s.date
    from public.sessions s where s.group_id = v_c and s.date = current_date - 1;
  perform public.asegurar_cargos(v_a);
  perform public.asegurar_cargos(v_b);
  perform public.asegurar_cargos(v_c);

  -- 1. Con el mes sin empezar: la cuota, y nada más.
  perform public.poner_forma_de_pago(v_a, v_f, 'per_period');
  perform set_config('prueba.v1',
    case when pg_temp.debe(v_f, v_a) = '36000 ' || v_mes then 'PASA'
         else 'FALLA - debe ' || pg_temp.debe(v_f, v_a) end, false);

  -- 2. Y si se equivocó, vuelve a como estaba.
  perform public.poner_forma_de_pago(v_a, v_f, 'per_session');
  perform set_config('prueba.v2',
    case when pg_temp.debe(v_f, v_a) = '10000' then 'PASA'
         else 'FALLA - debe ' || pg_temp.debe(v_f, v_a) end, false);

  -- 3. Con el mes empezado, la cuota espera al 1. Ir y volver no apila tramos.
  perform public.poner_forma_de_pago(v_b, v_f, 'per_period');
  perform public.poner_forma_de_pago(v_b, v_f, 'per_session');
  perform public.poner_forma_de_pago(v_b, v_f, 'per_period');
  select count(*) into v_n from public.enrollments
   where group_id = v_b and student_id = v_f and status = 'active';
  perform set_config('prueba.v3',
    case when extract(day from current_date) = 1 then 'PASA - hoy es 1: este caso no se puede armar'
         when v_n = 2 and pg_temp.debe(v_f, v_b) = '10000'
          and exists (select 1 from public.enrollments
                       where group_id = v_b and student_id = v_f and status = 'active'
                         and billing_mode = 'per_period' and start_date = v_que_sigue)
         then 'PASA'
         else 'FALLA - ' || v_n || ' tramos, debe ' || pg_temp.debe(v_f, v_b) end, false);

  -- 4. Todo junto reemplaza las clases sueltas, también la de ayer…
  perform public.poner_forma_de_pago(v_c, v_f, 'one_time');
  perform set_config('prueba.v4',
    case when pg_temp.debe(v_f, v_c) = '50000 unico' then 'PASA'
         else 'FALLA - debe ' || pg_temp.debe(v_f, v_c) end, false);

  -- 5. …y al volver, la de ayer se sigue debiendo.
  perform public.poner_forma_de_pago(v_c, v_f, 'per_session');
  perform set_config('prueba.v5',
    case when pg_temp.debe(v_f, v_c) = '10000, 10000' then 'PASA'
         else 'FALLA - debe ' || pg_temp.debe(v_f, v_c) end, false);

  -- Lo deja por mes, para ver qué encuentra el alumno cuando entra.
  perform public.poner_forma_de_pago(v_a, v_f, 'per_period');

  -- 6. Las piezas de adentro no se llaman de afuera, ni siendo profesor.
  begin
    perform public.aplicar_forma_de_pago(v_ins, 'one_time', null);
    perform set_config('prueba.v6', 'FALLA - se pudo llamar', false);
  exception when insufficient_privilege then
    perform set_config('prueba.v6', 'PASA', false);
  end;

  perform set_config('prueba.a', v_a::text, false);
  perform set_config('prueba.b', v_b::text, false);
  perform set_config('prueba.f', v_f::text, false);
end $$;

-- ----------------------------------------------------------------------------
-- Otro profesor no puede.
-- ----------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users where email = 'profe1@prueba.com'),
    'role','authenticated')::text, true);
set local role authenticated;

do $$
begin
  perform public.poner_forma_de_pago(
    current_setting('prueba.a')::uuid, current_setting('prueba.f')::uuid, 'per_session');
  perform set_config('prueba.v7', 'FALLA - cambio al alumno de otro', false);
exception when others then
  perform set_config('prueba.v7',
    case when sqlstate = '42501' then 'PASA' else 'FALLA - ' || sqlerrm end, false);
end $$;

-- ----------------------------------------------------------------------------
-- El alumno entra: se le pregunta igual, y manda lo que elige.
-- ----------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users where email = 'alumno1@prueba.com'),
    'role','authenticated')::text, true);
set local role authenticated;

do $$
declare
  v_a uuid := current_setting('prueba.a')::uuid;
  v_b uuid := current_setting('prueba.b')::uuid;
  v_f uuid := current_setting('prueba.f')::uuid;
  v_modo text;
begin
  select f ->> 'modo' into v_modo
    from public.invitaciones_pendientes() i, jsonb_array_elements(i.formas_de_pago) f
   where i.student_id = v_f and (f ->> 'grupo_id')::uuid = v_a;

  perform public.aceptar_invitacion(v_f, 'Ana Prueba', jsonb_build_array(
    jsonb_build_object('grupo_id', v_a, 'modo', 'per_session'),
    jsonb_build_object('grupo_id', v_b, 'modo', 'per_session')));

  perform set_config('prueba.v8',
    case when v_modo = 'per_period' and pg_temp.debe(v_f, v_a) = '10000'
          and pg_temp.debe(v_f, v_b) = '10000'
         then 'PASA'
         else 'FALLA - venia ' || coalesce(v_modo, 'sin forma') || ', debe '
              || pg_temp.debe(v_f, v_a) || ' y ' || pg_temp.debe(v_f, v_b) end, false);
end $$;

-- ----------------------------------------------------------------------------
-- Y desde ahí, el profesor ya no la toca.
-- ----------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users where email = 'profe2@prueba.com'),
    'role','authenticated')::text, true);
set local role authenticated;

do $$
begin
  perform public.poner_forma_de_pago(
    current_setting('prueba.a')::uuid, current_setting('prueba.f')::uuid, 'per_period');
  perform set_config('prueba.v9', 'FALLA - la cambio despues de aceptar', false);
exception when others then
  perform set_config('prueba.v9',
    case when sqlerrm like 'Ya aceptó%' then 'PASA' else 'FALLA - ' || sqlerrm end, false);
end $$;

-- ----------------------------------------------------------------------------
-- Dos tramos seguidos, con el primero ya terminado: se elige sobre el que corre.
-- ----------------------------------------------------------------------------
do $$
declare
  v_f uuid := current_setting('prueba.f')::uuid;
  v_t uuid := (select tenant_id from public.students where id = current_setting('prueba.f')::uuid);
  v_d uuid;
begin
  insert into public.groups (tenant_id, name, format, price_per_session, price_per_period)
  values (v_t, 'Dos tramos', 'regular', 10000, 36000) returning id into v_d;
  insert into public.enrollments
    (tenant_id, group_id, student_id, billing_mode, start_date, end_date)
  values (v_t, v_d, v_f, 'per_session', current_date - 40, current_date - 10),
         (v_t, v_d, v_f, 'per_period',  current_date - 9, null);
  perform set_config('prueba.d', v_d::text, false);
end $$;

reset role;
select set_config('request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users where email = 'alumno1@prueba.com'),
    'role','authenticated')::text, true);
set local role authenticated;

do $$
declare
  v_d uuid := current_setting('prueba.d')::uuid;
  v_n int;
begin
  perform public.elegir_forma_de_pago(v_d, 'per_period');
  select count(*) into v_n from public.enrollments
   where group_id = v_d and status = 'active'
     and (end_date is null or end_date >= current_date);
  perform set_config('prueba.v10',
    case when v_n = 1
          and pg_temp.debe(current_setting('prueba.f')::uuid, v_d) = '36000 ' || to_char(current_date, 'YYYY-MM')
         then 'PASA'
         else 'FALLA - ' || v_n || ' tramos corriendo, debe '
              || pg_temp.debe(current_setting('prueba.f')::uuid, v_d) end, false);
end $$;

select 'Mes sin empezar: queda la cuota y nada mas'                     as prueba,
       coalesce(current_setting('prueba.v1', true), 'NO SE EJECUTO')    as resultado
union all select 'Volver atras deja todo como estaba',
       coalesce(current_setting('prueba.v2', true), 'NO SE EJECUTO')
union all select 'Mes empezado: la cuota desde el 1, sin apilar tramos',
       coalesce(current_setting('prueba.v3', true), 'NO SE EJECUTO')
union all select 'Todo junto reemplaza las clases sueltas',
       coalesce(current_setting('prueba.v4', true), 'NO SE EJECUTO')
union all select 'Y al volver, las clases que debia las sigue debiendo',
       coalesce(current_setting('prueba.v5', true), 'NO SE EJECUTO')
union all select 'Las piezas de adentro no se llaman de afuera',
       coalesce(current_setting('prueba.v6', true), 'NO SE EJECUTO')
union all select 'Otro profesor no puede',
       coalesce(current_setting('prueba.v7', true), 'NO SE EJECUTO')
union all select 'Cuando el alumno entra, elige el y manda lo suyo',
       coalesce(current_setting('prueba.v8', true), 'NO SE EJECUTO')
union all select 'Una vez que acepto, el profe ya no la toca',
       coalesce(current_setting('prueba.v9', true), 'NO SE EJECUTO')
union all select 'Con un tramo terminado, se elige sobre el que corre',
       coalesce(current_setting('prueba.v10', true), 'NO SE EJECUTO');

rollback;
