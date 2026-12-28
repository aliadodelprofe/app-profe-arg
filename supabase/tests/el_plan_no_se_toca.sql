-- ============================================================================
-- PRUEBA DE QUE EL PLAN NO LO TOCA EL PROFE  (migración 0057)
--
-- El riesgo es de plata: un dueño que se cambia el plan, o la fecha de alta de la que
-- salen los días de prueba, usa la app sin pagar. Y el riesgo al revés: que por cerrarlo
-- no pueda guardar el nombre o el logo de su escuela.
--
-- Arma su propia escuela, y todo corre en una transacción que se DESHACE al final.
--
-- REQUISITOS: aislamiento.sql ya corrido.
-- AVISO: dispara la alerta de Supabase. Inserta y actualiza; no queda nada.
-- ============================================================================

begin;

select set_config('prueba.profe1',
  (select id::text from auth.users where email = 'profe1@prueba.com'), false);
select set_config('prueba.profe2',
  (select id::text from auth.users where email = 'profe2@prueba.com'), false);

select set_config('request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users where email = 'profe2@prueba.com'),
    'role','authenticated')::text, true);
set local role authenticated;

do $$
declare v_t uuid; v_n int;
begin
  perform public.create_tenant('Escuela Que No Pagó');
  select id into v_t from public.tenants where name = 'Escuela Que No Pagó';
  perform set_config('prueba.espacio', v_t::text, false);

  -- 1. El dueño no se cambia el plan.
  begin
    update public.tenants set plan = 'estudio' where id = v_t;
    perform set_config('prueba.v1', 'FALLA - se lo cambio', false);
  exception when insufficient_privilege then
    perform set_config('prueba.v1', 'PASA - la base lo rechazo', false);
  end;

  -- 2. Ni la fecha de alta, que es de donde salen los días de prueba.
  begin
    update public.tenants set created_at = now() + interval '1 year' where id = v_t;
    perform set_config('prueba.v2', 'FALLA - la cambio', false);
  exception when insufficient_privilege then
    perform set_config('prueba.v2', 'PASA - la base lo rechazo', false);
  end;

  -- 3. Ni colándolo al lado de algo que sí puede cambiar.
  begin
    update public.tenants set name = 'Otra', plan = 'pro' where id = v_t;
    perform set_config('prueba.v3', 'FALLA - se colo', false);
  exception when insufficient_privilege then
    perform set_config('prueba.v3', 'PASA - la base lo rechazo', false);
  end;

  -- 4. Ni creando la escuela por afuera de create_tenant, ya con plan.
  begin
    insert into public.tenants (name, plan) values ('Escuela Trucha', 'estudio');
    perform set_config('prueba.v4', 'FALLA - la creo', false);
  exception when insufficient_privilege then
    perform set_config('prueba.v4', 'PASA - la base lo rechazo', false);
  end;

  -- 5. El nombre y el logo, sí.
  update public.tenants set name = 'Escuela Con Nombre Nuevo', avatar_url = 'https://ejemplo/logo.png'
   where id = v_t;
  get diagnostics v_n = row_count;
  perform set_config('prueba.v5',
    case when v_n = 1 and exists (
      select 1 from public.tenants
       where id = v_t and name = 'Escuela Con Nombre Nuevo'
         and avatar_url = 'https://ejemplo/logo.png' and plan = 'trial')
     then 'PASA' else 'FALLA - no se guardo' end, false);
end $$;

-- ----------------------------------------------------------------------------
-- 6. Un profe de afuera no toca ni el nombre.
-- ----------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims',
  json_build_object('sub', current_setting('prueba.profe1'), 'role','authenticated')::text, true);
set local role authenticated;

do $$
declare v_n int;
begin
  update public.tenants set name = 'Intruso' where id = current_setting('prueba.espacio')::uuid;
  get diagnostics v_n = row_count;
  perform set_config('prueba.v6', case when v_n = 0 then 'PASA' else 'FALLA - la renombro' end, false);
end $$;

-- ----------------------------------------------------------------------------
-- 7. Y uno del equipo que no es dueño, tampoco: da clases, no renombra la escuela.
-- ----------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims',
  json_build_object('sub', current_setting('prueba.profe2'), 'role','authenticated')::text, true);
set local role authenticated;
insert into public.tenant_members (tenant_id, user_id, role)
values (current_setting('prueba.espacio')::uuid, current_setting('prueba.profe1')::uuid, 'teacher');

reset role;
select set_config('request.jwt.claims',
  json_build_object('sub', current_setting('prueba.profe1'), 'role','authenticated')::text, true);
set local role authenticated;

do $$
declare v_e uuid := current_setting('prueba.espacio')::uuid; v_n int;
begin
  update public.tenants set name = 'Del equipo' where id = v_e;
  get diagnostics v_n = row_count;
  perform set_config('prueba.v7',
    case when v_n = 0 and exists (select 1 from public.tenants where id = v_e)
         then 'PASA' else 'FALLA - la renombro, o no llego a verla' end, false);
end $$;

select 'El dueño NO se cambia el plan' as prueba,
       coalesce(current_setting('prueba.v1', true), 'NO SE EJECUTO') as resultado
union all
select 'Ni la fecha de alta',
       coalesce(current_setting('prueba.v2', true), 'NO SE EJECUTO')
union all
select 'Ni junto con el nombre',
       coalesce(current_setting('prueba.v3', true), 'NO SE EJECUTO')
union all
select 'Ni creando la escuela por afuera',
       coalesce(current_setting('prueba.v4', true), 'NO SE EJECUTO')
union all
select 'El nombre y el logo SI los cambia',
       coalesce(current_setting('prueba.v5', true), 'NO SE EJECUTO')
union all
select 'Un profe de afuera NO toca nada',
       coalesce(current_setting('prueba.v6', true), 'NO SE EJECUTO')
union all
select 'Uno del equipo que no es dueño, tampoco',
       coalesce(current_setting('prueba.v7', true), 'NO SE EJECUTO');

rollback;
