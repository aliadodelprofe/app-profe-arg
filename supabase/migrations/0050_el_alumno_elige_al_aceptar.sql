-- ============================================================================
-- Migración 0050 — El alumno elige cómo paga cuando acepta
--
-- Decidido el 23/12/2026. Para anotar a alguien, el profesor cargaba tres cosas:
-- el nombre, el correo y cómo paga. Dos no le tocaban. El nombre es del alumno
-- desde la 0023, y la forma de pago la elige él desde la 0017 — pero recién
-- después de haber aceptado la que le puso otro.
--
-- Ahora el profesor pone el correo. Al aceptar, el alumno pone su nombre y elige
-- entre los precios que el grupo tiene cargados.
--
-- MIENTRAS NO ELIGE, CORRE POR CLASE. Hay alumnos que tardan en entrar y otros
-- que no entran nunca, y las clases que toman hay que cobrarlas igual. Por clase
-- es lo único que se puede cobrar sin preguntar: se paga lo que se tomó.
--
-- QUÉ HACE ESTA MIGRACIÓN
--   1. una columna que dice si el alumno ya eligió
--   2. desde cuándo empieza la cuota de un grupo, en un solo lugar
--   3. cómo se sueltan los cobros que la elección deja sin sentido
--   4. la función con la que elige
--   5. aceptar la invitación, que ahora recibe el nombre y la elección
--   6. la lista de invitaciones, que ahora trae los precios para elegir
--   7. lo mismo para el que ya estaba en la escuela y lo suman a otro grupo
--   8. corrige un cobro doble que ya existía al cambiar de forma de pago
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. ¿YA ELIGIÓ?
--
-- Vacío quiere decir que está corriendo la forma con la que arrancó y que nadie
-- le preguntó. No alcanza con mirar billing_mode: "por clase" puede ser lo que
-- eligió o lo que le tocó por defecto, y son dos cosas distintas.
--
-- Los que ya aceptaron su invitación la aceptaron viendo cómo les iban a cobrar:
-- esos se dan por elegidos. A los que todavía no entraron se les va a preguntar.
-- ----------------------------------------------------------------------------
alter table public.enrollments
  add column if not exists billing_chosen_at timestamptz;

comment on column public.enrollments.billing_chosen_at is
  'Cuándo el alumno eligió cómo paga. Vacío: todavía no eligió, y corre la forma con la que lo anotaron.';

update public.enrollments e
   set billing_chosen_at = now()
  from public.students s
 where s.id = e.student_id
   and s.user_id is not null
   and e.billing_chosen_at is null;


-- ----------------------------------------------------------------------------
-- 2. DESDE CUÁNDO ARRANCA LA CUOTA DE UN GRUPO
--
-- Tres casos, y la regla es siempre la misma: la cuota no cobra clases que ya
-- pasaron ni un mes en el que no hay ninguna.
--
--   ya hubo alguna clase este mes     -> el 1 del mes que viene
--   la próxima es recién otro mes     -> el 1 de ese mes
--   si no                             -> este mes
--
-- Es de uso interno: la llaman las funciones de abajo, y nadie más.
-- ----------------------------------------------------------------------------
create or replace function public.desde_cuando_la_cuota(p_grupo_id uuid)
returns date
language plpgsql
stable
set search_path = public
as $$
declare
  v_mes     date := date_trunc('month', current_date)::date;
  v_que_sigue date := (date_trunc('month', current_date) + interval '1 month')::date;
  v_proxima date;
begin
  if exists (
    select 1 from public.sessions s
     where s.group_id = p_grupo_id
       and s.status = 'scheduled'
       and s.date >= v_mes
       and s.date < current_date
  ) then
    return v_que_sigue;
  end if;

  select min(s.date) into v_proxima
    from public.sessions s
   where s.group_id = p_grupo_id
     and s.status = 'scheduled'
     and s.date >= current_date;

  if v_proxima >= v_que_sigue then
    return date_trunc('month', v_proxima)::date;
  end if;
  return v_mes;
end;
$$;

revoke all on function public.desde_cuando_la_cuota(uuid) from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 3. SOLTAR LO QUE YA NO CORRESPONDE
--
-- asegurar_cargos() crea el cobro de la PRÓXIMA clase antes de que pase. Si el
-- alumno elige la cuota y esa clase entra en la cuota, el cobro suelto tiene que
-- irse: si no, paga la misma clase dos veces.
--
-- SI YA HABÍA PAGADO ALGO DE ESO, LA PLATA NO SE PIERDE. Se le saca el destino, y
-- vuelve a ser plata a favor: asegurar_imputaciones() la aplica a lo que venga
-- (0021). Los cobros se cancelan y no se borran, para que quede el rastro.
--
-- No toca los que el profesor haya cargado a mano, que no tienen clase ni mes.
--
--   p_desde  -> suelta los de esa fecha en adelante
--   nulo     -> suelta todos
--
-- También de uso interno: cancela deuda, así que no se puede llamar de afuera.
-- ----------------------------------------------------------------------------
create or replace function public.soltar_cargos(p_inscripcion_id uuid, p_desde date)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_ids uuid[];
begin
  select array_agg(c.id) into v_ids
    from public.charges c
    left join public.sessions s on s.id = c.session_id
   where c.enrollment_id = p_inscripcion_id
     and c.status = 'active'
     and (c.session_id is not null or c.period is not null)
     and (
       p_desde is null
       or s.date >= p_desde
       or (c.period ~ '^[0-9]{4}-[0-9]{2}$' and c.period >= to_char(p_desde, 'YYYY-MM'))
     );

  if v_ids is null then
    return 0;
  end if;

  delete from public.payment_allocations a where a.charge_id = any(v_ids);
  update public.charges c set status = 'cancelled' where c.id = any(v_ids);
  return array_length(v_ids, 1);
end;
$$;

revoke all on function public.soltar_cargos(uuid, date) from public, anon, authenticated;


-- ----------------------------------------------------------------------------
-- 4. ELEGIR
--
-- Vale UNA vez por grupo: es la primera elección, la que nadie le había
-- preguntado. De ahí en adelante se cambia con cambiar_forma_de_pago(), que rige
-- desde el 1 del mes siguiente. Si esta se pudiera repetir, sería la forma de
-- rehacer un mes que ya se cursó.
--
--   por clase   -> sigue como estaba
--   por mes     -> desde la fecha del punto 2; hasta ahí, por clase
--   todo junto  -> desde el principio. Lo que haya pagado de clases sueltas se
--                  descuenta, porque el precio entero ya las incluye
--
-- "security definer" porque el alumno no puede escribir en enrollments, y no
-- tiene que poder. Lo primero que hace es comprobar que la inscripción sea suya.
-- ----------------------------------------------------------------------------
create or replace function public.elegir_forma_de_pago(
  p_grupo_id uuid,
  p_modo     text
)
returns date          -- desde cuándo vale
language plpgsql
security definer
set search_path = public
as $$
declare
  v_grupo  public.groups;
  v_ins    public.enrollments;
  v_futura record;
  v_precio numeric;
  v_desde  date;
begin
  if p_modo not in ('per_session', 'per_period', 'one_time') then
    raise exception 'Forma de pago desconocida';
  end if;

  -- La suya, vigente y sin elegir. `for update`: dos toques seguidos al botón no
  -- pueden entrar los dos.
  select e.* into v_ins
    from public.enrollments e
    join public.students s on s.id = e.student_id
   where e.group_id = p_grupo_id
     and s.user_id = auth.uid()
     and e.status = 'active'
     and e.billing_chosen_at is null
   order by e.start_date
   limit 1
     for update of e;

  if v_ins.id is null then
    raise exception 'En ese grupo no hay nada para elegir';
  end if;

  select * into v_grupo from public.groups where id = p_grupo_id;
  v_precio := case p_modo
                when 'per_session' then v_grupo.price_per_session
                when 'per_period'  then v_grupo.price_per_period
                else                    v_grupo.price_one_time
              end;
  if v_precio is null then
    raise exception 'Ese grupo no tiene precio para esa forma de pago. Pedíselo a tu profe.';
  end if;

  -- Hasta hoy, el que se sumaba con el mes empezado quedaba con dos tramos: por
  -- clase hasta fin de mes y la cuota desde el 1. Como va a elegir de cero, el
  -- segundo se va y el primero queda abierto.
  for v_futura in
    select e.id from public.enrollments e
     where e.group_id = p_grupo_id
       and e.student_id = v_ins.student_id
       and e.status = 'active'
       and e.id <> v_ins.id
       and e.start_date > current_date
  loop
    perform public.soltar_cargos(v_futura.id, null);
    update public.enrollments
       set status = 'ended', end_date = current_date, billing_chosen_at = now()
     where id = v_futura.id;
    update public.enrollments set end_date = null where id = v_ins.id;
  end loop;

  if p_modo = v_ins.billing_mode then
    v_desde := v_ins.start_date;
    update public.enrollments set billing_chosen_at = now() where id = v_ins.id;

  elsif p_modo = 'one_time' then
    v_desde := v_ins.start_date;
    perform public.soltar_cargos(v_ins.id, null);
    update public.enrollments
       set billing_mode = p_modo, billing_chosen_at = now()
     where id = v_ins.id;

  else
    v_desde := public.desde_cuando_la_cuota(p_grupo_id);
    perform public.soltar_cargos(v_ins.id, v_desde);

    if v_ins.start_date >= v_desde then
      -- Se anotó este mes y todavía no hubo clases: no hay nada atrás que
      -- conservar, así que cambia y listo.
      update public.enrollments
         set billing_mode = p_modo, billing_chosen_at = now()
       where id = v_ins.id;
    else
      -- Dos arreglos seguidos, que es como esta base cuenta un cambio (0017).
      update public.enrollments
         set end_date = v_desde - 1, billing_chosen_at = now()
       where id = v_ins.id;
      insert into public.enrollments
        (tenant_id, group_id, student_id, billing_mode, start_date, status, billing_chosen_at)
      values
        (v_ins.tenant_id, p_grupo_id, v_ins.student_id, p_modo, v_desde, 'active', now());
    end if;
  end if;

  -- Que lo que eligió se vea ya, y no mañana después de la tarea de la noche. Y si
  -- quedó plata a favor, que se aplique antes de que la vea como deuda.
  perform public.asegurar_cargos(p_grupo_id);
  perform public.asegurar_imputaciones(v_ins.tenant_id);

  return v_desde;
end;
$$;

revoke all on function public.elegir_forma_de_pago(uuid, text) from public, anon;
grant execute on function public.elegir_forma_de_pago(uuid, text) to authenticated;


-- ----------------------------------------------------------------------------
-- 5. ACEPTAR, CON EL NOMBRE Y LA ELECCIÓN
--
-- Todo en una sola función, y no en tres llamadas seguidas: si se cortara la
-- conexión en el medio, quedaría adentro de la escuela sin nombre o sin haber
-- elegido. O pasa todo, o no pasa nada.
--
-- Cuando el profesor no pone un nombre, la ficha guarda el correo en su lugar:
-- así aparece en la lista y en la asistencia con algo que se reconoce. De acá no
-- se sale sin un nombre de verdad.
--
-- p_formas: [{"grupo_id": "...", "modo": "per_period"}, …], una por cada grupo
-- con más de un precio.
-- ----------------------------------------------------------------------------
drop function if exists public.aceptar_invitacion(uuid);

create or replace function public.aceptar_invitacion(
  p_student_id uuid,
  p_nombre     text  default null,
  p_formas     jsonb default '[]'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_correo text;
  v_nombre text;
  v_forma  record;
begin
  select u.email into v_correo
    from auth.users u
   where u.id = auth.uid()
     and u.email_confirmed_at is not null;

  if v_correo is null then
    raise exception 'Confirmá tu correo antes de aceptar';
  end if;

  update public.students s
     set user_id   = auth.uid(),
         full_name = coalesce(nullif(btrim(p_nombre), ''), s.full_name)
   where s.id = p_student_id
     and s.user_id is null
     and s.invite_rejected_at is null
     and lower(s.email) = lower(v_correo)
  returning s.full_name into v_nombre;

  if not found then
    raise exception 'Esa invitación ya no está disponible';
  end if;

  if lower(btrim(v_nombre)) = lower(v_correo) then
    raise exception 'Falta tu nombre';
  end if;

  for v_forma in
    select f.grupo_id, f.modo
      from jsonb_to_recordset(coalesce(p_formas, '[]'::jsonb)) as f(grupo_id uuid, modo text)
  loop
    -- Que el grupo sea de ESTA invitación: aceptar una no contesta por otra.
    if not exists (
      select 1 from public.enrollments e
       where e.student_id = p_student_id
         and e.group_id = v_forma.grupo_id
         and e.status = 'active'
    ) then
      raise exception 'Ese grupo no es de esta invitación';
    end if;
    perform public.elegir_forma_de_pago(v_forma.grupo_id, v_forma.modo);
  end loop;
end;
$$;

revoke all on function public.aceptar_invitacion(uuid, text, jsonb) from public, anon;
grant execute on function public.aceptar_invitacion(uuid, text, jsonb) to authenticated;


-- ----------------------------------------------------------------------------
-- 6. LA LISTA DE INVITACIONES, CON LOS PRECIOS PARA ELEGIR
--
-- Es la de la 0038 con dos cambios:
--
--   anotado_como    viene vacío si el profesor no puso un nombre
--   formas_de_pago  trae un renglón por GRUPO con sus tres precios, y no uno por
--                   inscripción con el precio que le había tocado
-- ----------------------------------------------------------------------------
create or replace function public.invitaciones_pendientes()
returns table (
  student_id      uuid,
  escuela         text,
  disciplina      text,
  anotado_como    text,
  grupos          text,
  formas_de_pago  jsonb
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_correo text;
begin
  select u.email into v_correo
    from auth.users u
   where u.id = auth.uid()
     and u.email_confirmed_at is not null;

  if v_correo is null then
    return;
  end if;

  return query
    select s.id,
           t.name,
           (select string_agg(
                     d.name || coalesce(' ' || td.nota, ''),
                     ' · ' order by d.orden, d.name)
              from public.tenant_disciplines td
              join public.disciplines d on d.slug = td.slug
             where td.tenant_id = t.id),
           case when lower(btrim(s.full_name)) = lower(btrim(s.email))
                then null else s.full_name end,
           coalesce(
             (select string_agg(distinct g.name, ', ')
                from public.enrollments e
                join public.groups g on g.id = e.group_id
               where e.student_id = s.id and e.status = 'active'),
             'sin grupo todavía'),
           coalesce(
             (select jsonb_agg(
                       jsonb_build_object(
                         'grupo_id',     g.id,
                         'grupo',        g.name,
                         'modo',         x.billing_mode,
                         'desde',        x.start_date,
                         'por_clase',    g.price_per_session,
                         'por_mes',      g.price_per_period,
                         'todo_junto',   g.price_one_time,
                         'cuota_desde',  public.desde_cuando_la_cuota(g.id)
                       ) order by g.name)
                from (select distinct on (e.group_id)
                             e.group_id, e.billing_mode, e.start_date
                        from public.enrollments e
                       where e.student_id = s.id and e.status = 'active'
                       order by e.group_id, e.start_date) x
                join public.groups g on g.id = x.group_id),
             '[]'::jsonb)
      from public.students s
      join public.tenants t on t.id = s.tenant_id
     where lower(s.email) = lower(v_correo)
       and s.user_id is null
       and s.invite_rejected_at is null
     order by s.created_at;
end;
$$;

revoke all on function public.invitaciones_pendientes() from public;
grant execute on function public.invitaciones_pendientes() to authenticated;


-- ----------------------------------------------------------------------------
-- 7. EL QUE YA ESTABA EN LA ESCUELA
--
-- A ese no le llega una invitación: su ficha ya es suya. Pero si lo suman a otro
-- grupo con más de un precio, también hay que preguntarle.
--
-- Un grupo con un solo precio no aparece: no hay nada que elegir. Si mañana el
-- profesor le agrega la cuota, aparece ese día.
-- ----------------------------------------------------------------------------
create or replace function public.mis_formas_por_elegir()
returns table (
  student_id   uuid,
  grupo_id     uuid,
  grupo        text,
  modo         text,
  desde        date,
  por_clase    numeric,
  por_mes      numeric,
  todo_junto   numeric,
  cuota_desde  date
)
language sql
stable
security definer
set search_path = public
as $$
  select distinct on (e.student_id, g.id)
         e.student_id, g.id, g.name, e.billing_mode, e.start_date,
         g.price_per_session, g.price_per_period, g.price_one_time,
         public.desde_cuando_la_cuota(g.id)
    from public.enrollments e
    join public.students s on s.id = e.student_id
    join public.groups g   on g.id = e.group_id
   where s.user_id = auth.uid()
     and e.status = 'active'
     and e.billing_chosen_at is null
     and (e.end_date is null or e.end_date >= current_date)
     and (g.end_date is null or g.end_date >= current_date)
     and num_nonnulls(g.price_per_session, g.price_per_period, g.price_one_time) > 1
   order by e.student_id, g.id, e.start_date;
$$;

revoke all on function public.mis_formas_por_elegir() from public, anon;
grant execute on function public.mis_formas_por_elegir() to authenticated;


-- ----------------------------------------------------------------------------
-- 8. CAMBIAR DE FORMA DE PAGO, SIN COBRAR DOS VECES
--
-- Es la función de la 0017 con dos cosas más.
--
-- a) EL COBRO DOBLE. El 28 de diciembre, el que paga por clase ya tiene creado el
--    cobro de su próxima clase, la del 4 de enero. Si ese día se pasaba a la
--    cuota, el cobro del 4 quedaba y el 1 se le sumaba la cuota de enero, que ya
--    la incluye. Ahora se suelta todo lo que caiga del 1 en adelante.
--
-- b) Cambiar también es elegir: al que lo hace no hay que preguntarle de nuevo.
-- ----------------------------------------------------------------------------
create or replace function public.cambiar_forma_de_pago(
  p_grupo_id uuid,
  p_modo     text
)
returns date          -- desde cuándo vale
language plpgsql
security definer
set search_path = public
as $$
declare
  v_grupo    public.groups;
  v_ficha    uuid;
  v_precio   numeric;
  v_fin_mes  date := (date_trunc('month', current_date) + interval '1 month - 1 day')::date;
  v_inicio   date := (date_trunc('month', current_date) + interval '1 month')::date;
  v_futura   uuid;
  v_ins      record;
begin
  if p_modo not in ('per_session', 'per_period') then
    raise exception 'Forma de pago desconocida';
  end if;

  select * into v_grupo from public.groups where id = p_grupo_id;
  if v_grupo.id is null then
    raise exception 'Ese grupo no existe';
  end if;

  -- ¿Quién es esta persona en esa escuela? Si no tiene ficha ahí, no tiene
  -- nada que cambiar.
  select s.id into v_ficha
    from public.students s
   where s.user_id = auth.uid()
     and s.tenant_id = v_grupo.tenant_id;

  if v_ficha is null then
    raise exception 'No estás anotado en esa escuela';
  end if;

  -- Y que el grupo tenga precio para esa forma. Sin precio, el alumno
  -- quedaría cursando sin que se le genere ningún cargo: parecería gratis
  -- hasta que alguien se diera cuenta.
  v_precio := case p_modo
                when 'per_session' then v_grupo.price_per_session
                else                    v_grupo.price_per_period
              end;
  if v_precio is null then
    raise exception 'Esa clase todavía no tiene precio para esa forma de pago. Pedíselo a tu profe.';
  end if;

  -- 0. Soltar lo que se haya cobrado por adelantado del mes que viene.
  for v_ins in
    select e.id from public.enrollments e
     where e.group_id = p_grupo_id
       and e.student_id = v_ficha
       and e.status = 'active'
  loop
    perform public.soltar_cargos(v_ins.id, v_inicio);
  end loop;

  -- 1. Cerrar a fin de mes lo que hoy está vigente y llegaría al mes que viene.
  --    Lo que ya venía con fecha de fin antes del 30 se deja como está: alguien
  --    ya decidió eso.
  update public.enrollments e
     set end_date = v_fin_mes
   where e.group_id = p_grupo_id
     and e.student_id = v_ficha
     and e.status = 'active'
     and e.start_date <= v_fin_mes
     and (e.end_date is null or e.end_date > v_fin_mes);

  -- 2. El arreglo del mes que viene. Si ya existe uno —porque se sumó a mitad
  --    de mes, o porque ya cambió de opinión antes— se le corrige la forma en
  --    vez de crear otro. Si no, se crea.
  select e.id into v_futura
    from public.enrollments e
   where e.group_id = p_grupo_id
     and e.student_id = v_ficha
     and e.status = 'active'
     and e.start_date = v_inicio
   limit 1;

  if v_futura is not null then
    update public.enrollments set billing_mode = p_modo where id = v_futura;
  else
    insert into public.enrollments
      (tenant_id, group_id, student_id, billing_mode, start_date, status)
    values
      (v_grupo.tenant_id, p_grupo_id, v_ficha, p_modo, v_inicio, 'active');
  end if;

  -- 3. Ya eligió.
  update public.enrollments
     set billing_chosen_at = coalesce(billing_chosen_at, now())
   where group_id = p_grupo_id
     and student_id = v_ficha
     and status = 'active';

  return v_inicio;
end;
$$;

revoke all on function public.cambiar_forma_de_pago(uuid, text) from public, anon;
grant execute on function public.cambiar_forma_de_pago(uuid, text) to authenticated;


-- ----------------------------------------------------------------------------
-- VERIFICACIÓN
--
-- Una fila. `sin_elegir` son los que todavía no aceptaron su invitación: a esos
-- se les va a preguntar cuando entren.
-- ----------------------------------------------------------------------------
select count(*) filter (where billing_chosen_at is not null) as ya_eligieron,
       count(*) filter (where billing_chosen_at is null)     as sin_elegir
  from public.enrollments
 where status = 'active';
