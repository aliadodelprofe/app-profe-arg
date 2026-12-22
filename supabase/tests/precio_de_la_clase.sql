-- ============================================================================
-- PRUEBA DEL PRECIO DE LA CLASE SUELTA EN LA CUOTA  (migración 0048)
--
-- Lo que se prueba es que cada cuota se acuerde del precio de SU momento: que lo
-- anote sola, que cambiar el precio después no la toque, y que no se lo ponga a
-- cargos que no son cuotas. Y que el alumno lo pueda leer pero no cambiar.
--
-- Usa cuotas de 2001: ahí no hay datos reales con los que mezclarse.
-- Todo corre dentro de una transacción que se DESHACE al final.
-- REQUISITOS: aislamiento.sql y aislamiento_alumno.sql ya corridos.
-- AVISO: dispara la alerta de Supabase.
-- ============================================================================

begin;

-- Con `perform` y no con `select`: un select imprime sus filas, y el corredor
-- leía este "NO CONCLUYENTE" de arranque como si fuera el resultado.
do $$
begin
  for n in 1..6 loop
    perform set_config('prueba.p' || n, 'SIN DATOS - NO CONCLUYENTE', true);
  end loop;
end $$;

select set_config('request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users where email = 'profe2@prueba.com'),
    'role','authenticated')::text, true);
set local role authenticated;

do $$
declare
  v_tenant uuid;
  v_grupo  uuid;
  v_alumno uuid;
  v_ins    uuid;
  v_enero  uuid;
  v_precio numeric;
  v_monto  numeric;
  v_n      int;
begin
  select e.tenant_id, e.group_id, e.student_id, e.id
    into v_tenant, v_grupo, v_alumno, v_ins
    from public.enrollments e
    join public.groups g   on g.id = e.group_id
    join public.students s on s.id = e.student_id
    join public.tenants t  on t.id = e.tenant_id
   where t.name = 'Escuela de Prueba 2'
     and g.name = 'Grupo de Prueba'
     and s.full_name = 'Alumno Portal'
   limit 1;
  if v_ins is null then return; end if;

  update public.enrollments set billing_mode = 'per_period' where id = v_ins;
  update public.groups set price_per_session = 5000, price_per_period = 18000 where id = v_grupo;

  -- ---------------------------------------------------------------------- 1
  insert into public.charges (tenant_id, enrollment_id, student_id, concept, amount, period)
  values (v_tenant, v_ins, v_alumno, 'PRUEBA cuota enero', 18000, '2001-01')
  returning id, session_price, amount into v_enero, v_precio, v_monto;
  perform set_config('prueba.p1',
    case when v_precio = 5000 and v_monto = 18000 then 'PASA'
         else 'FALLA - anoto ' || coalesce(v_precio::text, 'nada') end, true);

  -- ---------------------------------------------------------------------- 2
  update public.groups set price_per_session = 7000 where id = v_grupo;
  insert into public.charges (tenant_id, enrollment_id, student_id, concept, amount, period)
  values (v_tenant, v_ins, v_alumno, 'PRUEBA cuota febrero', 18000, '2001-02')
  returning session_price into v_precio;
  select session_price into v_monto from public.charges where id = v_enero;
  perform set_config('prueba.p2',
    case when v_monto = 5000 and v_precio = 7000 then 'PASA'
         else 'FALLA - enero ' || coalesce(v_monto::text, 'nada')
              || ', febrero ' || coalesce(v_precio::text, 'nada') end, true);

  -- ---------------------------------------------------------------------- 3
  insert into public.charges (tenant_id, enrollment_id, student_id, concept, amount, period)
  values (v_tenant, v_ins, v_alumno, 'PRUEBA suelto', 1000, null),
         (v_tenant, v_ins, v_alumno, 'PRUEBA suelto', 1000, 'unico');
  select count(*) into v_n from public.charges
   where student_id = v_alumno and concept = 'PRUEBA suelto' and session_price is not null;
  perform set_config('prueba.p3',
    case when v_n = 0 then 'PASA' else 'FALLA - le puso precio a un cargo que no es cuota' end, true);

  -- ---------------------------------------------------------------------- 4
  update public.groups set price_per_session = null where id = v_grupo;
  begin
    insert into public.charges (tenant_id, enrollment_id, student_id, concept, amount, period)
    values (v_tenant, v_ins, v_alumno, 'PRUEBA cuota marzo', 18000, '2001-03')
    returning session_price into v_precio;
    perform set_config('prueba.p4',
      case when v_precio is null then 'PASA' else 'FALLA - invento un precio' end, true);
  exception when others then
    perform set_config('prueba.p4', 'FALLA - no dejo crear la cuota: ' || sqlerrm, true);
  end;
end $$;

-- Ahora entra el alumno.
reset role;
select set_config('request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users where email = 'alumno1@prueba.com'),
    'role','authenticated')::text, true);
set local role authenticated;

do $$
declare
  v_precio numeric;
  v_n      int;
begin
  select session_price into v_precio
    from public.charges where concept = 'PRUEBA cuota enero';
  if not found then return; end if;
  perform set_config('prueba.p5',
    case when v_precio = 5000 then 'PASA' else 'FALLA - no lo pudo leer' end, true);

  begin
    update public.charges set session_price = 99999 where concept = 'PRUEBA cuota enero';
    get diagnostics v_n = row_count;
    perform set_config('prueba.p6',
      case when v_n = 0 then 'PASA' else 'FALLA - lo pudo cambiar' end, true);
  exception when insufficient_privilege then
    perform set_config('prueba.p6', 'PASA - la base le devolvio error (42501)', true);
  end;
end $$;

reset role;

select * from (values
  ('La cuota anota sola cuanto salia la clase',        current_setting('prueba.p1', true)),
  ('Cambiar el precio no toca las cuotas anteriores',  current_setting('prueba.p2', true)),
  ('Un cargo que no es cuota queda sin precio',        current_setting('prueba.p3', true)),
  ('Sin precio por clase, la cuota se crea igual',     current_setting('prueba.p4', true)),
  ('El alumno lo puede leer en su cuota',              current_setting('prueba.p5', true)),
  ('El alumno NO lo puede cambiar',                    current_setting('prueba.p6', true))
) as r(prueba, resultado);

rollback;
