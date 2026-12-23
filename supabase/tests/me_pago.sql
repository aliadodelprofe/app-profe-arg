-- ============================================================================
-- PRUEBA DE anotar_pago Y borrar_pago_anotado  (migración 0052)
--
-- El profesor da por entrada plata que la app no vio. Los riesgos: que un alumno se
-- anote pagos solo, que un profesor los anote en la escuela de otro, que borrar uno se
-- lleve plata que no era de ese pago, y que se pueda borrar uno que avisó el alumno.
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

-- Lo que debe y lo que tiene a favor, en un renglón. Temporal: se va con el rollback.
create function pg_temp.cuenta(p_ficha uuid) returns text language sql as $$
  select coalesce((select 'debe ' || saldo::int || ', a favor ' || a_favor::int
                     from public.student_account where student_id = p_ficha), 'sin cuenta')
$$;

do $$
declare
  v_t uuid; v_f uuid; v_r record; v_pago uuid; v_n int;
begin
  perform public.create_tenant('Escuela Que Cobra');
  select id into v_t from public.tenants where name = 'Escuela Que Cobra';
  insert into public.students (tenant_id, full_name, email)
  values (v_t, 'Paga En Mano', 'paga@prueba.com') returning id into v_f;
  insert into public.charges (tenant_id, student_id, concept, amount, due_date) values
    (v_t, v_f, 'Clase vieja', 10000, current_date - 14),
    (v_t, v_f, 'Clase nueva', 10000, current_date - 7);

  -- 1. Paga una parte: cubre primero lo más viejo.
  select * into v_r from public.anotar_pago(v_f, 15000, current_date, 'cash');
  select count(*) into v_n from public.charges c
   where c.student_id = v_f and c.concept = 'Clase vieja'
     and (select sum(a.amount) from public.payment_allocations a where a.charge_id = c.id) = 10000;
  perform set_config('prueba.v1',
    case when v_r.imputado = 15000 and v_r.sin_imputar = 0 and v_n = 1
          and pg_temp.cuenta(v_f) = 'debe 5000, a favor 0'
         then 'PASA' else 'FALLA - ' || pg_temp.cuenta(v_f) end, false);

  -- 2. Paga de más: lo que sobra queda a favor.
  select * into v_r from public.anotar_pago(v_f, 8000, current_date - 1, 'transfer');
  perform set_config('prueba.v2',
    case when v_r.imputado = 5000 and v_r.sin_imputar = 3000
          and pg_temp.cuenta(v_f) = 'debe 0, a favor 3000'
         then 'PASA' else 'FALLA - ' || pg_temp.cuenta(v_f) end, false);

  -- 3. Queda como corresponde: confirmado, por quién, cuándo y cómo.
  select count(*) into v_n from public.payments
   where student_id = v_f and status = 'confirmed' and recorded_by_teacher
     and confirmed_by = auth.uid() and confirmed_at is not null
     and ((amount = 15000 and method = 'cash' and paid_on = current_date)
       or (amount = 8000 and method = 'transfer' and paid_on = current_date - 1));
  perform set_config('prueba.v3',
    case when v_n = 2 then 'PASA' else 'FALLA - hay ' || v_n || ' bien guardados' end, false);

  -- 4. Borra el de 15.000. Los 8.000 siguen, y pasan a cubrir la más vieja.
  select id into v_pago from public.payments where student_id = v_f and amount = 15000;
  perform public.borrar_pago_anotado(v_pago);
  perform set_config('prueba.v4',
    case when pg_temp.cuenta(v_f) = 'debe 12000, a favor 0'
          and not exists (select 1 from public.payment_allocations where payment_id = v_pago)
          and (select sum(a.amount) from public.payment_allocations a
                join public.payments p on p.id = a.payment_id where p.student_id = v_f) = 8000
         then 'PASA' else 'FALLA - ' || pg_temp.cuenta(v_f) end, false);

  -- 5. Dos veces no.
  begin
    perform public.borrar_pago_anotado(v_pago);
    perform set_config('prueba.v5', 'FALLA - lo borro dos veces', false);
  exception when others then
    perform set_config('prueba.v5', 'PASA', false);
  end;

  -- 6. Ni cero, ni de la semana que viene.
  begin
    perform public.anotar_pago(v_f, 0, current_date, 'cash');
    perform set_config('prueba.v6', 'FALLA - anoto un pago de cero', false);
  exception when others then
    begin
      perform public.anotar_pago(v_f, 100, current_date + 7, 'cash');
      perform set_config('prueba.v6', 'FALLA - anoto un pago del futuro', false);
    exception when others then
      perform set_config('prueba.v6', 'PASA', false);
    end;
  end;

  -- El que avisó el alumno, para el control 7. Y la ficha pasa a ser de alumno1.
  insert into public.payments (tenant_id, student_id, amount, status, confirmed_at)
  values (v_t, v_f, 1000, 'confirmed', now()) returning id into v_pago;
  begin
    perform public.borrar_pago_anotado(v_pago);
    perform set_config('prueba.v7', 'FALLA - borro un pago que aviso el alumno', false);
  exception when others then
    perform set_config('prueba.v7', 'PASA', false);
  end;

  perform set_config('prueba.f', v_f::text, false);
  perform set_config('prueba.t', v_t::text, false);
  select id::text into v_r from public.payments where student_id = v_f and amount = 8000;
  perform set_config('prueba.pago', v_r.id, false);
end $$;

reset role;
update public.students set user_id = current_setting('prueba.alumno1')::uuid
 where id = current_setting('prueba.f')::uuid;

-- ----------------------------------------------------------------------------
-- El alumno: lo ve, y no puede ni anotarse uno ni borrarlo.
-- ----------------------------------------------------------------------------
select set_config('request.jwt.claims',
  json_build_object('sub', current_setting('prueba.alumno1'), 'role','authenticated')::text, true);
set local role authenticated;

do $$
declare
  v_f uuid := current_setting('prueba.f')::uuid;
  v_t uuid := current_setting('prueba.t')::uuid;
  v_n int := 0;
begin
  perform set_config('prueba.v8',
    case when exists (select 1 from public.payments
                       where id = current_setting('prueba.pago')::uuid and recorded_by_teacher)
         then 'PASA' else 'FALLA - no lo ve' end, false);

  begin
    perform public.anotar_pago(v_f, 5000, current_date, 'cash');
  exception when insufficient_privilege then v_n := v_n + 1; end;
  begin
    insert into public.payments (tenant_id, student_id, amount, status, recorded_by_teacher)
    values (v_t, v_f, 5000, 'declared', true);
  exception when insufficient_privilege then v_n := v_n + 1; end;
  begin
    perform public.borrar_pago_anotado(current_setting('prueba.pago')::uuid);
  exception when insufficient_privilege then v_n := v_n + 1; end;
  perform set_config('prueba.v9',
    case when v_n = 3 then 'PASA' else 'FALLA - la base rechazo ' || v_n || ' de 3' end, false);

  -- Avisar uno, como siempre, sigue andando.
  insert into public.payments (tenant_id, student_id, amount) values (v_t, v_f, 2000);
  perform set_config('prueba.v10', 'PASA', false);
exception when others then
  perform set_config('prueba.v10', 'FALLA - ' || sqlerrm, false);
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
declare v_n int := 0;
begin
  begin
    perform public.anotar_pago(current_setting('prueba.f')::uuid, 5000, current_date, 'cash');
  exception when insufficient_privilege then v_n := v_n + 1; end;
  begin
    perform public.borrar_pago_anotado(current_setting('prueba.pago')::uuid);
  exception when insufficient_privilege then v_n := v_n + 1; end;
  perform set_config('prueba.v11',
    case when v_n = 2 then 'PASA' else 'FALLA - la base rechazo ' || v_n || ' de 2' end, false);
end $$;

select 'Un pago en mano cubre primero lo mas viejo'                     as prueba,
       coalesce(current_setting('prueba.v1', true), 'NO SE EJECUTO')    as resultado
union all select 'Lo que sobra queda a favor',
       coalesce(current_setting('prueba.v2', true), 'NO SE EJECUTO')
union all select 'Se guarda confirmado, con quien, cuando y como',
       coalesce(current_setting('prueba.v3', true), 'NO SE EJECUTO')
union all select 'Borrarlo devuelve la deuda y no toca los otros pagos',
       coalesce(current_setting('prueba.v4', true), 'NO SE EJECUTO')
union all select 'No se borra dos veces',
       coalesce(current_setting('prueba.v5', true), 'NO SE EJECUTO')
union all select 'Ni de cero ni con fecha futura',
       coalesce(current_setting('prueba.v6', true), 'NO SE EJECUTO')
union all select 'Uno que aviso el alumno no se borra',
       coalesce(current_setting('prueba.v7', true), 'NO SE EJECUTO')
union all select 'El alumno lo ve en su cuenta',
       coalesce(current_setting('prueba.v8', true), 'NO SE EJECUTO')
union all select 'El alumno no se anota pagos ni los borra',
       coalesce(current_setting('prueba.v9', true), 'NO SE EJECUTO')
union all select 'Y puede seguir avisando los suyos',
       coalesce(current_setting('prueba.v10', true), 'NO SE EJECUTO')
union all select 'Otro profesor no puede',
       coalesce(current_setting('prueba.v11', true), 'NO SE EJECUTO');

rollback;
