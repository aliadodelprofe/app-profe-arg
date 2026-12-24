-- ============================================================================
-- PRUEBA DE dejar_de_dar_el_grupo / volver_a_dar_el_grupo  (migración 0054)
--
-- Los riesgos: que siga cobrando un grupo que no va más, que al dejarlo se pierda una
-- deuda o plata que alguien ya había puesto, que el alumno se quede sin lo que vio, y
-- que lo pueda cerrar otro profesor o el alumno.
--
-- Arma su propia escuela, y todo corre en una transacción que se DESHACE al final.
--
-- REQUISITOS: aislamiento.sql y aislamiento_alumno.sql ya corridos.
-- AVISO: dispara la alerta de Supabase. Inserta, actualiza y borra; no queda nada.
-- ============================================================================

begin;

select set_config('prueba.alumno1',
  (select id::text from auth.users where email = 'alumno1@prueba.com'), false);
select set_config('request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users where email = 'profe2@prueba.com'),
    'role','authenticated')::text, true);
set local role authenticated;

do $$
declare
  v_t uuid; v_g uuid; v_f uuid; v_h uuid; v_n int; v_m int; v_borradas int; v_dada uuid; v_x text;
begin
  perform public.create_tenant('Escuela Que Cierra Un Grupo');
  select id into v_t from public.tenants where name = 'Escuela Que Cierra Un Grupo';

  insert into public.groups (tenant_id, name, format, price_per_session, price_per_period)
  values (v_t, 'El que se deja', 'regular', 10000, 30000) returning id into v_g;
  -- Todos los días, para que siempre haya una mañana.
  insert into public.group_schedule (tenant_id, group_id, weekday, start_time, duration_min)
  select v_t, v_g, d, '19:00', 60 from generate_series(0, 6) d;
  insert into public.sessions (tenant_id, group_id, date, start_time, recap)
  values (v_t, v_g, current_date - 7, '19:00', 'Lo que vimos') returning id into v_dada;

  -- Uno por clase, que paga por adelantado la que viene. Otro con la cuota, que debe.
  insert into public.students (tenant_id, full_name, email)
  values (v_t, 'Por Clase', 'alumno1@prueba.com') returning id into v_f;
  insert into public.students (tenant_id, full_name, email)
  values (v_t, 'Por Mes', 'pormes@prueba.com') returning id into v_h;
  insert into public.enrollments (tenant_id, group_id, student_id, billing_mode, start_date, status)
  values (v_t, v_g, v_f, 'per_session', current_date + 1, 'active'),
         (v_t, v_g, v_h, 'per_period', current_date - 7, 'active');
  perform public.asegurar_clases(v_g);
  perform public.asegurar_cargos(v_g);
  perform public.anotar_pago(v_f, 10000, current_date, 'cash');

  -- Una de las que venían ya estaba cancelada.
  update public.sessions set status = 'cancelled' where group_id = v_g and date = current_date + 3;
  select count(*) into v_n from public.sessions
   where group_id = v_g and date > current_date and status = 'scheduled';

  -- 1. Se deja: borra las que venían, y dice cuántas.
  v_borradas := public.dejar_de_dar_el_grupo(v_g, current_date);
  select count(*) into v_m from public.sessions
   where group_id = v_g and date > current_date and status = 'scheduled';
  perform set_config('prueba.v1',
    case when v_n > 20 and v_borradas = v_n and v_m = 0 then 'PASA'
         else 'FALLA - habia ' || v_n || ', borro ' || v_borradas || ', quedan ' || v_m end, false);

  -- 2. La de hoy y las dadas quedan, con lo que se vio.
  select count(*) into v_n from public.sessions where group_id = v_g and date <= current_date;
  perform set_config('prueba.v2',
    case when v_n = 2 and exists (select 1 from public.sessions where id = v_dada and recap is not null)
         then 'PASA' else 'FALLA - quedan ' || v_n end, false);

  -- 3. Lo que había pagado de una clase que no va a haber le queda a favor.
  select 'debe ' || saldo::int || ', a favor ' || a_favor::int into v_x
    from public.student_account where student_id = v_f;
  perform set_config('prueba.v3',
    case when v_x = 'debe 0, a favor 10000' then 'PASA' else 'FALLA - ' || coalesce(v_x, 'sin cuenta') end, false);

  -- 4. Y la cuota del mes se sigue debiendo.
  select saldo::int::text into v_x from public.student_account where student_id = v_h;
  perform set_config('prueba.v4',
    case when v_x = '30000' then 'PASA' else 'FALLA - debe ' || coalesce(v_x, 'nada') end, false);

  -- 5. No genera nada más, aunque alguien lo pida.
  select count(*) into v_n from public.asegurar_clases(v_g);
  update public.charges set status = 'cancelled' where student_id = v_h;
  v_m := public.asegurar_cargos(v_g);
  update public.charges set status = 'active' where student_id = v_h;
  perform set_config('prueba.v5',
    case when v_n = 0 and v_m = 0 then 'PASA'
         else 'FALLA - ' || v_n || ' clases y ' || v_m || ' cobros' end, false);

  -- 6. Los alumnos siguen en el grupo, pero no cuentan como activos en el Resumen.
  select count(*) into v_n from public.enrollments where group_id = v_g and status = 'active';
  select activos_al_cierre into v_m from public.tenant_month_summary
   where tenant_id = v_t and mes = to_char(current_date, 'YYYY-MM');
  perform set_config('prueba.v6',
    case when v_n = 2 and v_m = 0 then 'PASA'
         else 'FALLA - inscriptos ' || v_n || ', activos ' || coalesce(v_m::text, 'sin fila') end, false);

  -- 7. Dejarlo dos veces no hace nada.
  perform set_config('prueba.v7',
    case when public.dejar_de_dar_el_grupo(v_g, current_date) = 0 then 'PASA' else 'FALLA' end, false);

  -- 8. Vuelve: con sus clases, sus alumnos, y sin resucitar la cancelada.
  perform public.volver_a_dar_el_grupo(v_g);
  select count(*) into v_n from public.sessions
   where group_id = v_g and date > current_date and status = 'scheduled';
  select count(*) into v_m from public.sessions
   where group_id = v_g and date = current_date + 3 and status = 'scheduled';
  perform set_config('prueba.v8',
    case when v_n = v_borradas and v_m = 0 then 'PASA'
         else 'FALLA - volvieron ' || v_n || ' de ' || v_borradas || ', canceladas ' || v_m end, false);

  -- 9. Y lo que tenía a favor paga la primera clase, sin cobrarle dos veces.
  select 'debe ' || saldo::int || ', a favor ' || a_favor::int into v_x
    from public.student_account where student_id = v_f;
  select count(*) into v_n from public.charges where student_id = v_f and status = 'active';
  perform set_config('prueba.v9',
    case when v_x = 'debe 0, a favor 0' and v_n = 1 then 'PASA'
         else 'FALLA - ' || coalesce(v_x, 'sin cuenta') || ', cobros ' || v_n end, false);

  -- 10. Un día que no es hoy no entra: borraría clases dadas.
  begin
    perform public.dejar_de_dar_el_grupo(v_g, current_date - 30);
    perform set_config('prueba.v10', 'FALLA - acepto otra fecha', false);
  exception when others then
    perform set_config('prueba.v10', 'PASA', false);
  end;

  -- 11. La formación que terminó no cobra más cuotas. La que sigue, sí.
  insert into public.groups (tenant_id, name, format, start_date, end_date, price_per_period)
  values (v_t, 'La que termino', 'cycle', current_date - 120, current_date - 60, 30000) returning id into v_g;
  insert into public.enrollments (tenant_id, group_id, student_id, billing_mode, start_date, status)
  values (v_t, v_g, v_h, 'per_period', current_date - 120, 'active');
  v_n := public.asegurar_cargos(v_g);
  update public.groups set end_date = current_date + 10 where id = v_g;
  v_m := public.asegurar_cargos(v_g);
  perform set_config('prueba.v11',
    case when v_n = 0 and v_m = 1 then 'PASA'
         else 'FALLA - terminada ' || v_n || ', en marcha ' || v_m end, false);

  -- Para las que siguen: el primero, dejado, y la ficha con su dueño.
  select id into v_g from public.groups where tenant_id = v_t and name = 'El que se deja';
  perform public.dejar_de_dar_el_grupo(v_g, current_date);
  perform set_config('prueba.grupo', v_g::text, false);
  perform set_config('prueba.clase', v_dada::text, false);
  perform set_config('prueba.ficha', v_f::text, false);
end $$;

reset role;
update public.students set user_id = current_setting('prueba.alumno1')::uuid
 where id = current_setting('prueba.ficha')::uuid;

-- ----------------------------------------------------------------------------
-- 12 y 13. El alumno conserva lo que vio, no tiene nada que elegir, y no puede
-- volver a abrir el grupo.
-- ----------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', current_setting('prueba.alumno1'), 'role','authenticated')::text, true);
set local role authenticated;

do $$
declare v_n int; v_g uuid := current_setting('prueba.grupo')::uuid;
begin
  select count(*) into v_n from public.mis_formas_por_elegir() where grupo_id = v_g;
  perform set_config('prueba.v12',
    case when v_n = 0 and exists (
      select 1 from public.sessions
       where id = current_setting('prueba.clase')::uuid and recap = 'Lo que vimos')
     then 'PASA' else 'FALLA - ' || v_n || ' por elegir, o perdio la clase' end, false);
  begin
    perform public.volver_a_dar_el_grupo(v_g);
    perform set_config('prueba.v13', 'FALLA - lo abrio el alumno', false);
  exception when others then
    perform set_config('prueba.v13', 'PASA - la base le devolvio error (' || sqlstate || ')', false);
  end;
end $$;

-- ----------------------------------------------------------------------------
-- 14. Otro profesor tampoco, ni dejarlo ni volver.
-- ----------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users where email = 'profe1@prueba.com'),
    'role','authenticated')::text, true);
set local role authenticated;

do $$
declare v_g uuid := current_setting('prueba.grupo')::uuid; v_n int := 0;
begin
  begin perform public.dejar_de_dar_el_grupo(v_g, current_date); v_n := v_n + 1;
  exception when insufficient_privilege then null; end;
  begin perform public.volver_a_dar_el_grupo(v_g); v_n := v_n + 1;
  exception when insufficient_privilege then null; end;
  perform set_config('prueba.v14',
    case when v_n = 0 then 'PASA' else 'FALLA - pudo ' || v_n || ' de 2' end, false);
end $$;

select 'Al dejarlo se borran las que venian' as prueba,
       coalesce(current_setting('prueba.v1', true), 'NO SE EJECUTO') as resultado
union all
select 'La de hoy y las dadas quedan',
       coalesce(current_setting('prueba.v2', true), 'NO SE EJECUTO')
union all
select 'Lo pagado por adelantado queda a favor',
       coalesce(current_setting('prueba.v3', true), 'NO SE EJECUTO')
union all
select 'La cuota del mes se sigue debiendo',
       coalesce(current_setting('prueba.v4', true), 'NO SE EJECUTO')
union all
select 'No genera clases ni cobros',
       coalesce(current_setting('prueba.v5', true), 'NO SE EJECUTO')
union all
select 'Los alumnos siguen, y no cuentan como activos',
       coalesce(current_setting('prueba.v6', true), 'NO SE EJECUTO')
union all
select 'Dejarlo dos veces no hace nada',
       coalesce(current_setting('prueba.v7', true), 'NO SE EJECUTO')
union all
select 'Vuelve con sus clases, sin la cancelada',
       coalesce(current_setting('prueba.v8', true), 'NO SE EJECUTO')
union all
select 'Lo que tenia a favor paga la que vuelve',
       coalesce(current_setting('prueba.v9', true), 'NO SE EJECUTO')
union all
select 'Otra fecha que no es hoy no entra',
       coalesce(current_setting('prueba.v10', true), 'NO SE EJECUTO')
union all
select 'La formacion terminada no cobra mas',
       coalesce(current_setting('prueba.v11', true), 'NO SE EJECUTO')
union all
select 'El alumno conserva lo que vio',
       coalesce(current_setting('prueba.v12', true), 'NO SE EJECUTO')
union all
select 'El alumno NO lo vuelve a abrir',
       coalesce(current_setting('prueba.v13', true), 'NO SE EJECUTO')
union all
select 'Otro profe NO lo toca',
       coalesce(current_setting('prueba.v14', true), 'NO SE EJECUTO');

rollback;
