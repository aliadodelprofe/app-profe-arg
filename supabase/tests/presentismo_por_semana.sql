-- ============================================================================
-- PRUEBA DEL PRESENTISMO POR SEMANA DEL MES  (migración 0047)
--
-- Lo que se prueba son los bordes —el 7 y el 8, el 21 y el 22, y el 31 que no
-- puede caer en una quinta semana—, lo que no tiene que contar, y que un
-- profesor no vea las semanas de otro.
--
-- Usa clases de enero de 2001: ahí no hay datos reales con los que mezclarse.
-- Todo corre dentro de una transacción que se DESHACE al final.
-- REQUISITOS: aislamiento.sql y aislamiento_alumno.sql ya corridos.
-- AVISO: dispara la alerta de Supabase.
-- ============================================================================

begin;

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
  v_clase  uuid;
  v_caso   record;
  v_texto  text;
  v_n      int;
begin
  perform set_config('prueba.s1', 'SIN DATOS - NO CONCLUYENTE', true);
  perform set_config('prueba.s2', 'SIN DATOS - NO CONCLUYENTE', true);
  perform set_config('prueba.s3', 'SIN DATOS - NO CONCLUYENTE', true);

  select g.tenant_id, g.id into v_tenant, v_grupo
    from public.groups g
    join public.tenants t on t.id = g.tenant_id
   where t.name = 'Escuela de Prueba 2' and g.name = 'Grupo de Prueba'
   limit 1;
  select s.id into v_alumno
    from public.students s
   where s.tenant_id = v_tenant and s.full_name = 'Alumno Portal'
   limit 1;
  if v_grupo is null or v_alumno is null then return; end if;

  perform set_config('prueba.semana_tenant', v_tenant::text, true);

  for v_caso in
    select * from (values
      (date '2001-01-01', 'scheduled', 'present'),
      (date '2001-01-07', 'scheduled', 'absent'),
      (date '2001-01-08', 'scheduled', 'present'),
      (date '2001-01-21', 'scheduled', 'present'),
      (date '2001-01-22', 'scheduled', 'present'),
      (date '2001-01-31', 'scheduled', 'present'),
      -- estas dos no tienen que contar
      (date '2001-01-09', 'scheduled', 'excused'),
      (date '2001-01-10', 'cancelled', 'present'),
      -- y esta todavía no pasó
      ((current_date + 400), 'scheduled', 'present')
    ) as c(dia, clase, marca)
  loop
    insert into public.sessions (tenant_id, group_id, date, title, status)
    values (v_tenant, v_grupo, v_caso.dia, 'PRUEBA semana', v_caso.clase)
    returning id into v_clase;
    insert into public.attendance (tenant_id, session_id, student_id, status)
    values (v_tenant, v_clase, v_alumno, v_caso.marca);
  end loop;

  -- semana:presentes/computadas
  select string_agg(semana || ':' || presentes || '/' || computadas, ' ' order by semana)
    into v_texto
    from public.tenant_week_attendance
   where tenant_id = v_tenant and mes = '2001-01';

  perform set_config('prueba.s1',
    case when v_texto = '1:1/2 2:1/1 3:1/1 4:2/2' then 'PASA'
         else 'FALLA - dio ' || coalesce(v_texto, 'nada') end, true);

  select count(*) into v_n
    from public.tenant_week_attendance
   where tenant_id = v_tenant and mes > to_char(current_date, 'YYYY-MM');
  perform set_config('prueba.s2',
    case when v_n = 0 then 'PASA' else 'FALLA - conto una clase que no paso' end, true);
end $$;

-- Ahora entra el otro profesor.
reset role;
select set_config('request.jwt.claims',
  json_build_object(
    'sub', (select id from auth.users where email = 'profe1@prueba.com'),
    'role','authenticated')::text, true);
set local role authenticated;

do $$
declare
  v_tenant uuid := nullif(current_setting('prueba.semana_tenant', true), '')::uuid;
  v_n int;
begin
  if v_tenant is null then return; end if;
  select count(*) into v_n
    from public.tenant_week_attendance where tenant_id = v_tenant;
  perform set_config('prueba.s3',
    case when v_n = 0 then 'PASA' else 'FALLA - FUGA DE DATOS' end, true);
end $$;

reset role;

select * from (values
  ('Cada dia cae en su semana, y lo que no cuenta no cuenta', current_setting('prueba.s1', true)),
  ('Una clase que no paso no aparece',                        current_setting('prueba.s2', true)),
  ('Otro profesor NO ve estas semanas',                       current_setting('prueba.s3', true))
) as r(prueba, resultado);

rollback;
