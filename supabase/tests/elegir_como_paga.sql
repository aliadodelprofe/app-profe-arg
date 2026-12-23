-- ============================================================================
-- PRUEBA DE elegir_forma_de_pago Y DE ACEPTAR CON NOMBRE  (migración 0050)
--
-- El alumno decide cómo le cobran escribiendo en tablas que no puede tocar, y la
-- función CANCELA deuda. Los riesgos: que quede pagando dos veces la misma clase,
-- que se pierda plata que ya pagó, que elija dos veces para rehacer un mes, y que
-- alguien use esto para borrarse —o borrarle a otro— lo que debe.
--
-- Arma SU PROPIA escuela, con sus grupos y su alumno: así no depende de lo que
-- haya quedado de otras pruebas ni de las fichas que alumno1 tenga en otro lado.
--
-- Todo corre en una transacción que se DESHACE al final.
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

-- ----------------------------------------------------------------------------
-- La escuela. Un grupo por cada caso:
--
--   Sin empezar   la primera clase es hoy: la cuota vale desde este mes
--   Empezado      ya hubo una ayer: la cuota vale desde el mes que viene
--   Taller        por clase o todo junto, y ya pagó una clase suelta
-- ----------------------------------------------------------------------------
do $$
declare
  v_t uuid; v_a uuid; v_b uuid; v_c uuid; v_f uuid; v_pago uuid; v_cargo uuid;
begin
  perform public.create_tenant('Escuela Para Elegir');
  select id into v_t from public.tenants where name = 'Escuela Para Elegir';

  insert into public.groups (tenant_id, name, format, price_per_session, price_per_period)
  values (v_t, 'Sin empezar', 'regular', 10000, 36000) returning id into v_a;
  insert into public.groups (tenant_id, name, format, price_per_session, price_per_period)
  values (v_t, 'Empezado', 'regular', 10000, 36000) returning id into v_b;
  insert into public.groups (tenant_id, name, format, price_per_session, price_one_time)
  values (v_t, 'Taller', 'cycle', 10000, 50000) returning id into v_c;

  insert into public.sessions (tenant_id, group_id, date) values
    (v_t, v_a, current_date), (v_t, v_b, current_date - 1),
    (v_t, v_b, current_date), (v_t, v_c, current_date);

  -- El profe puso sólo el correo: la ficha lo guarda en el lugar del nombre.
  insert into public.students (tenant_id, full_name, email)
  values (v_t, 'alumno1@prueba.com', 'alumno1@prueba.com') returning id into v_f;

  insert into public.enrollments (tenant_id, group_id, student_id, billing_mode)
  values (v_t, v_a, v_f, 'per_session'), (v_t, v_b, v_f, 'per_session'),
         (v_t, v_c, v_f, 'per_session');

  perform public.asegurar_cargos(v_a);
  perform public.asegurar_cargos(v_b);
  perform public.asegurar_cargos(v_c);

  -- Ya pagó la clase suelta del taller.
  select c.id into v_cargo from public.charges c
    join public.enrollments e on e.id = c.enrollment_id where e.group_id = v_c;
  insert into public.payments (tenant_id, student_id, amount, status, confirmed_at)
  values (v_t, v_f, 10000, 'confirmed', now()) returning id into v_pago;
  insert into public.payment_allocations (tenant_id, payment_id, charge_id, amount)
  values (v_t, v_pago, v_cargo, 10000);

  perform set_config('prueba.t', v_t::text, false);
  perform set_config('prueba.a', v_a::text, false);
  perform set_config('prueba.b', v_b::text, false);
  perform set_config('prueba.c', v_c::text, false);
  perform set_config('prueba.f', v_f::text, false);
  perform set_config('prueba.v1',
    case when (select count(*) from public.charges where student_id = v_f and status = 'active'
                and session_id is not null) = 3
         then 'PASA' else 'FALLA - no se generaron los tres cobros por clase' end, false);
end $$;

-- ----------------------------------------------------------------------------
-- Como el alumno: la invitación, y las tres formas de aceptarla mal.
-- ----------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users where email = 'alumno1@prueba.com'),
    'role','authenticated')::text, true);
set local role authenticated;

do $$
declare
  v_f uuid := current_setting('prueba.f')::uuid;
  v_a uuid := current_setting('prueba.a')::uuid;
  v_b uuid := current_setting('prueba.b')::uuid;
  v_c uuid := current_setting('prueba.c')::uuid;
  v_i record;
  v_formas jsonb;
begin
  -- 2. Sin nombre viene vacío, y trae un renglón por grupo con sus precios.
  select * into v_i from public.invitaciones_pendientes() where student_id = v_f;
  perform set_config('prueba.v2',
    case when v_i.anotado_como is null
          and jsonb_array_length(v_i.formas_de_pago) = 3
          and (v_i.formas_de_pago -> 1 ->> 'por_mes')::numeric = 36000
         then 'PASA' else 'FALLA - ' || coalesce(v_i.anotado_como, 'sin nombre') || ' / '
              || coalesce(v_i.formas_de_pago::text, 'nada') end, false);

  v_formas := jsonb_build_array(
    jsonb_build_object('grupo_id', v_a, 'modo', 'per_period'),
    jsonb_build_object('grupo_id', v_b, 'modo', 'per_period'),
    jsonb_build_object('grupo_id', v_c, 'modo', 'one_time'));

  -- 3. Sin nombre no se entra.
  begin
    perform public.aceptar_invitacion(v_f, '  ', v_formas);
    perform set_config('prueba.v3', 'FALLA - lo dejo entrar sin nombre', false);
  exception when others then
    perform set_config('prueba.v3',
      case when sqlerrm = 'Falta tu nombre' then 'PASA' else 'FALLA - ' || sqlerrm end, false);
  end;

  -- 4. Una forma sin precio hace fallar TODO: no queda aceptada a medias.
  begin
    perform public.aceptar_invitacion(v_f, 'Ana Prueba', jsonb_build_array(
      jsonb_build_object('grupo_id', v_a, 'modo', 'one_time')));
    perform set_config('prueba.v4', 'FALLA - acepto una forma sin precio', false);
  exception when others then
    perform set_config('prueba.v4',
      case when exists (select 1 from public.invitaciones_pendientes() where student_id = v_f)
           then 'PASA' else 'FALLA - quedo aceptada a medias' end, false);
  end;

  -- Y ahora bien.
  perform public.aceptar_invitacion(v_f, ' Ana Prueba ', v_formas);

  -- 5. Elegir otra vez no se puede.
  begin
    perform public.elegir_forma_de_pago(v_a, 'per_session');
    perform set_config('prueba.v10', 'FALLA - dejo elegir dos veces', false);
  exception when others then
    perform set_config('prueba.v10', 'PASA', false);
  end;

  -- 6. Las piezas que cancelan deuda no se pueden llamar de afuera.
  begin
    perform public.soltar_cargos((select id from public.enrollments
      where student_id = v_f and group_id = v_b limit 1), null);
    perform set_config('prueba.v11', 'FALLA - un alumno pudo soltar sus cobros', false);
  exception when insufficient_privilege then
    perform set_config('prueba.v11', 'PASA', false);
  end;
end $$;

-- ----------------------------------------------------------------------------
-- Lo que quedó, mirado sin candado.
-- ----------------------------------------------------------------------------
reset role;

do $$
declare
  v_f uuid := current_setting('prueba.f')::uuid;
  v_a uuid := current_setting('prueba.a')::uuid;
  v_b uuid := current_setting('prueba.b')::uuid;
  v_c uuid := current_setting('prueba.c')::uuid;
  v_mes date := date_trunc('month', current_date)::date;
  v_que_sigue date := (date_trunc('month', current_date) + interval '1 month')::date;
  v_txt text;
  v_cuenta record;
  v_n int;
begin
  select full_name into v_txt from public.students where id = v_f;
  perform set_config('prueba.v5',
    case when v_txt = 'Ana Prueba' then 'PASA' else 'FALLA - quedo ' || v_txt end, false);

  -- Sin empezar: la cuota de este mes y NADA más. El cobro de la clase de hoy se fue.
  select string_agg(c.amount::int || coalesce(' ' || c.period, ''), ', ' order by c.amount) into v_txt
    from public.charges c join public.enrollments e on e.id = c.enrollment_id
   where e.group_id = v_a and c.status = 'active';
  perform set_config('prueba.v6',
    case when v_txt = '36000 ' || to_char(v_mes, 'YYYY-MM') then 'PASA'
         else 'FALLA - debe ' || coalesce(v_txt, 'nada') end, false);

  -- Empezado: la clase de hoy se paga suelta, y la cuota espera al mes que viene.
  -- El 1 de cada mes este caso no existe: ayer fue otro mes.
  select string_agg(c.amount::int || coalesce(' ' || c.period, ''), ', ') into v_txt
    from public.charges c join public.enrollments e on e.id = c.enrollment_id
   where e.group_id = v_b and c.status = 'active';
  select count(*) into v_n from public.enrollments
   where group_id = v_b and status = 'active' and billing_mode = 'per_period'
     and start_date = v_que_sigue;
  perform set_config('prueba.v7',
    case when extract(day from current_date) = 1 then 'PASA - hoy es 1: este caso no se puede armar'
         when v_txt = '10000' and v_n = 1 then 'PASA'
         else 'FALLA - debe ' || coalesce(v_txt, 'nada') || ', y ' || v_n || ' cuotas esperando' end,
    false);

  -- Taller: el precio entero, una vez.
  select string_agg(c.amount::int || coalesce(' ' || c.period, ''), ', ') into v_txt
    from public.charges c join public.enrollments e on e.id = c.enrollment_id
   where e.group_id = v_c and c.status = 'active';
  perform set_config('prueba.v8',
    case when v_txt = '50000 unico' then 'PASA' else 'FALLA - debe ' || coalesce(v_txt, 'nada') end,
    false);

  -- Los 10.000 que ya había pagado siguen estando, aplicados a lo que debe.
  select total_pagado, a_favor, saldo, total_cargos into v_cuenta
    from public.student_account where student_id = v_f;
  perform set_config('prueba.v9',
    case when v_cuenta.total_pagado + v_cuenta.a_favor = 10000
          and v_cuenta.a_favor = 0
          and v_cuenta.saldo = v_cuenta.total_cargos - 10000
         then 'PASA'
         else 'FALLA - pagado ' || v_cuenta.total_pagado || ', a favor ' || v_cuenta.a_favor end,
    false);
end $$;

-- ----------------------------------------------------------------------------
-- Ya está en la escuela, y el profe lo suma a otros grupos.
-- ----------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users where email = 'profe2@prueba.com'),
    'role','authenticated')::text, true);
set local role authenticated;

do $$
declare
  v_t uuid := current_setting('prueba.t')::uuid;
  v_f uuid := current_setting('prueba.f')::uuid;
  v_dos uuid; v_uno uuid; v_doble uuid;
begin
  insert into public.groups (tenant_id, name, format, price_per_session, price_per_period)
  values (v_t, 'Dos precios', 'regular', 10000, 36000) returning id into v_dos;
  insert into public.groups (tenant_id, name, format, price_per_session)
  values (v_t, 'Un precio', 'regular', 10000) returning id into v_uno;
  -- Su próxima clase es el mes que viene: el cobro ya nace, por adelantado.
  insert into public.groups (tenant_id, name, format, price_per_session, price_per_period)
  values (v_t, 'Cobro doble', 'regular', 10000, 36000) returning id into v_doble;
  insert into public.sessions (tenant_id, group_id, date)
  values (v_t, v_doble, (date_trunc('month', current_date) + interval '1 month 4 days')::date);

  insert into public.enrollments (tenant_id, group_id, student_id, billing_mode)
  values (v_t, v_dos, v_f, 'per_session'), (v_t, v_uno, v_f, 'per_session'),
         (v_t, v_doble, v_f, 'per_session');
  perform public.asegurar_cargos(v_doble);
  perform set_config('prueba.dos', v_dos::text, false);
  perform set_config('prueba.doble', v_doble::text, false);
end $$;

reset role;
select set_config('request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users where email = 'alumno1@prueba.com'),
    'role','authenticated')::text, true);
set local role authenticated;

do $$
declare
  v_f uuid := current_setting('prueba.f')::uuid;
  v_txt text;
begin
  select string_agg(grupo, ', ' order by grupo) into v_txt
    from public.mis_formas_por_elegir() where student_id = v_f;
  perform set_config('prueba.v12',
    case when v_txt = 'Cobro doble, Dos precios' then 'PASA'
         else 'FALLA - le pregunta por: ' || coalesce(v_txt, 'ninguno') end, false);

  perform public.cambiar_forma_de_pago(current_setting('prueba.doble')::uuid, 'per_period');

  select string_agg(grupo, ', ' order by grupo) into v_txt
    from public.mis_formas_por_elegir() where student_id = v_f;
  perform set_config('prueba.v14',
    case when v_txt = 'Dos precios' then 'PASA'
         else 'FALLA - le sigue preguntando por: ' || coalesce(v_txt, 'ninguno') end, false);
end $$;

reset role;
select set_config('prueba.v13',
  case when not exists (
         select 1 from public.charges c join public.enrollments e on e.id = c.enrollment_id
          where e.group_id = current_setting('prueba.doble')::uuid
            and c.status = 'active' and c.session_id is not null)
       then 'PASA' else 'FALLA - quedo el cobro de una clase que ya esta en la cuota' end, false);

-- ----------------------------------------------------------------------------
-- Y alguien de afuera no puede elegir por él.
-- ----------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users where email = 'profe1@prueba.com'),
    'role','authenticated')::text, true);
set local role authenticated;

do $$
begin
  perform public.elegir_forma_de_pago(current_setting('prueba.dos')::uuid, 'per_period');
  perform set_config('prueba.v15', 'FALLA - eligio por otra persona', false);
exception when others then
  perform set_config('prueba.v15', 'PASA', false);
end $$;

select 'Sin elegir, se cobra por clase'                                as prueba,
       coalesce(current_setting('prueba.v1', true), 'NO SE EJECUTO')   as resultado
union all select 'La invitacion trae los precios, y el nombre vacio si no hay',
       coalesce(current_setting('prueba.v2', true), 'NO SE EJECUTO')
union all select 'Sin nombre no se acepta',
       coalesce(current_setting('prueba.v3', true), 'NO SE EJECUTO')
-- Sin la palabra que busca correr.mjs para marcar un error: el nombre de un control
-- que la tenga da por rota una prueba que pasa.
union all select 'Una eleccion imposible no deja la invitacion a medias',
       coalesce(current_setting('prueba.v4', true), 'NO SE EJECUTO')
union all select 'Queda con el nombre que puso el alumno',
       coalesce(current_setting('prueba.v5', true), 'NO SE EJECUTO')
union all select 'Mes sin empezar: la cuota, y se va el cobro de la clase',
       coalesce(current_setting('prueba.v6', true), 'NO SE EJECUTO')
union all select 'Mes empezado: por clase, y la cuota desde el 1',
       coalesce(current_setting('prueba.v7', true), 'NO SE EJECUTO')
union all select 'Todo junto: el precio entero, una sola vez',
       coalesce(current_setting('prueba.v8', true), 'NO SE EJECUTO')
union all select 'Lo que ya habia pagado no se pierde',
       coalesce(current_setting('prueba.v9', true), 'NO SE EJECUTO')
union all select 'No se puede elegir dos veces',
       coalesce(current_setting('prueba.v10', true), 'NO SE EJECUTO')
union all select 'El alumno no puede soltar sus cobros por su cuenta',
       coalesce(current_setting('prueba.v11', true), 'NO SE EJECUTO')
union all select 'Al que ya estaba se le pregunta, solo si hay que elegir',
       coalesce(current_setting('prueba.v12', true), 'NO SE EJECUTO')
union all select 'Pasarse a la cuota no deja la clase cobrada aparte',
       coalesce(current_setting('prueba.v13', true), 'NO SE EJECUTO')
union all select 'Cambiar de forma tambien cuenta como elegir',
       coalesce(current_setting('prueba.v14', true), 'NO SE EJECUTO')
union all select 'Otra persona no puede elegir por el',
       coalesce(current_setting('prueba.v15', true), 'NO SE EJECUTO');

rollback;
