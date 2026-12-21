-- ============================================================================
-- Migración 0046 — La fecha de la clase, entera
--
-- Un cargo por clase se llamaba "Clase 29/09" y vencía el 29/09/2026. En la
-- pantalla de deudas del profesor eso obliga a escribir las dos cosas —"Clase
-- 29/09 · venció el 29/09/2026"— porque el nombre solo no dice de qué año es,
-- y un profesor que arrastra una deuda de hace catorce meses necesita saberlo.
--
-- Con el año adentro del nombre, el vencimiento deja de hacer falta: la fecha
-- se dice una vez. La pantalla ya sabe no repetirla cuando el nombre la trae.
--
-- La cuota mensual se queda como está —"Cuota diciembre 2026"— y ahí el
-- vencimiento SÍ se sigue mostrando, porque no es el mismo dato: la cuota es
-- de diciembre y puede vencer el 10, el 1 o el último día, según cómo cobre
-- cada profesor.
--
-- Dos cosas, las dos chicas: la función que crea los cargos de acá en
-- adelante, y los cargos que ya existen con el nombre corto.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. DE ACÁ EN ADELANTE
--
-- Es la misma función de la 0033 con un solo cambio: 'DD/MM' pasa a
-- 'DD/MM/YYYY' en el nombre del cargo por clase. Va entera porque
-- `create or replace function` no sabe cambiar una línea.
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

  for v_ins in
    select e.id, e.student_id, e.billing_mode, e.start_date, e.end_date
      from public.enrollments e
     where e.group_id = p_grupo_id
       and e.status = 'active'
       and (e.end_date is null or e.end_date >= current_date)
  loop
    v_desde := greatest(current_date, coalesce(v_ins.start_date, current_date));

    -- ---------------------------------------------------------------- por mes
    if v_ins.billing_mode = 'per_period' and v_grupo.price_per_period is not null then
      v_mes := date_trunc('month', current_date)::date;   -- el mes EN CURSO

      if (v_ins.start_date is null or v_mes >= date_trunc('month', v_ins.start_date)::date)
         and (v_ins.end_date is null or v_mes <= v_ins.end_date)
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
-- 2. LOS QUE YA ESTÁN
--
-- Sin esto, la app conviviría con dos formatos para siempre y la pantalla
-- seguiría repitiendo la fecha en los cargos viejos — que son justo los que
-- más importan, porque son los que alguien arrastra.
--
-- La fecha sale de la CLASE, no del nombre: el nombre tiene dos dígitos de día
-- y dos de mes y nada más, así que deducir el año de ahí sería adivinar. Los
-- cargos por clase siempre tienen `session_id`.
--
-- Sólo toca los que tienen el formato corto exacto: 'Clase ' y diez caracteres
-- de los cuales cinco son dígitos y dos barras. Un cargo que el profesor
-- renombró a mano —"Clase del jueves", "Clase de recupero"— no se toca.
-- ----------------------------------------------------------------------------
update public.charges c
   set concept = 'Clase ' || to_char(s.date, 'DD/MM/YYYY')
  from public.sessions s
 where s.id = c.session_id
   and c.concept ~ '^Clase [0-9]{2}/[0-9]{2}$';


-- ----------------------------------------------------------------------------
-- VERIFICACIÓN
-- ----------------------------------------------------------------------------
do $$
declare
  v_cortos int;
  v_largos int;
begin
  select count(*) into v_cortos from public.charges
   where concept ~ '^Clase [0-9]{2}/[0-9]{2}$';
  select count(*) into v_largos from public.charges
   where concept ~ '^Clase [0-9]{2}/[0-9]{2}/[0-9]{4}$';

  raise notice 'Cargos por clase con fecha entera: %', v_largos;

  if v_cortos > 0 then
    raise notice 'Quedaron % con el formato corto. Son cargos sin clase asociada: revisar a mano.', v_cortos;
  else
    raise notice 'No quedo ninguno con el formato corto.';
  end if;
end $$;
