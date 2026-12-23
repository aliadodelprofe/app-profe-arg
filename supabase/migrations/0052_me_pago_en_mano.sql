-- ============================================================================
-- Migración 0052 — "Me pagó": el profe anota un pago
--
-- Hasta acá un pago sólo podía nacer del lado del alumno: él avisaba y el profesor
-- confirmaba. Al que paga en efectivo, o no usa la app, no había forma de anotarle
-- que pagó: la deuda le crecía para siempre, y esa plata no aparecía en Cobrado.
--
-- Ahora la anota el profesor. No pasa por "a confirmar": el que confirma es él, y la
-- plata ya la tiene en la mano.
--
-- QUÉ HACE
--   1. una marca que dice que ese pago lo anotó el profe
--   2. anotar_pago(): lo guarda confirmado y lo aplica a lo que deba
--   3. borrar_pago_anotado(): para cuando se equivocó
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. QUIÉN LO ANOTÓ
--
-- Hace falta por dos cosas. El alumno tiene que ver que ese pago lo anotó su profe,
-- porque él no avisó nada. Y sólo esos se pueden borrar: un pago que avisó el alumno
-- es la palabra de los dos, y no lo puede hacer desaparecer uno solo.
--
-- Por eso mismo el alumno no puede ponerla: se rehace su regla con ese pedazo más.
-- El resto de la regla es la de la 0005, tal cual.
-- ----------------------------------------------------------------------------
alter table public.payments
  add column if not exists recorded_by_teacher boolean not null default false;

comment on column public.payments.recorded_by_teacher is
  'Verdadero si lo anotó el profe ("Me pagó"). Falso si lo avisó el alumno.';

drop policy if exists "un alumno declara un pago suyo" on public.payments;
create policy "un alumno declara un pago suyo"
  on public.payments for insert to authenticated
  with check (
        student_id in (select public.my_student_ids())
    and tenant_id  in (select public.my_student_tenant_ids())
    and status = 'declared'
    and confirmed_by is null
    and confirmed_at is null
    and not recorded_by_teacher
  );


-- ----------------------------------------------------------------------------
-- 2. ANOTARLO
--
-- Devuelve lo mismo que confirmar_pago(): cuánto se descontó de lo que debía y cuánto
-- quedó a favor. El reparto lo hace asegurar_imputaciones(), que ya sabe hacerlo —del
-- cobro más viejo al más nuevo— y que no deja que dos corridas repartan lo mismo.
--
-- NO es "security definer": corre con los permisos del profesor. Aunque la
-- comprobación de abajo se borrara por error, la base igual le rechazaría escribir en
-- la escuela de otro. Está para que el error diga qué pasó.
--
-- La fecha no puede ser del futuro. Se deja un día de margen porque el servidor cuenta
-- en otro huso, y un profesor que esté más al este puede estar ya en el día siguiente.
-- ----------------------------------------------------------------------------
create or replace function public.anotar_pago(
  p_student_id uuid,
  p_monto      numeric,
  p_fecha      date,
  p_metodo     text default 'cash'
)
returns table (imputado numeric, sin_imputar numeric)
language plpgsql
set search_path = public
as $$
declare
  v_tenant uuid;
  v_pago   uuid;
  v_usado  numeric;
begin
  select s.tenant_id into v_tenant from public.students s where s.id = p_student_id;
  if v_tenant is null or v_tenant not in (select public.my_tenant_ids()) then
    raise exception 'Ese alumno no es de un espacio tuyo' using errcode = '42501';
  end if;

  if p_monto is null or p_monto <= 0 then
    raise exception 'Poné cuánto te pagó';
  end if;
  if p_fecha is null or p_fecha > current_date + 1 then
    raise exception 'La fecha del pago no puede ser posterior a hoy';
  end if;
  if p_metodo not in ('cash', 'transfer') then
    raise exception 'Forma de pago desconocida';
  end if;

  insert into public.payments
    (tenant_id, student_id, amount, method, paid_on, status,
     confirmed_by, confirmed_at, recorded_by_teacher)
  values
    (v_tenant, p_student_id, p_monto, p_metodo, p_fecha, 'confirmed',
     auth.uid(), now(), true)
  returning id into v_pago;

  perform public.asegurar_imputaciones(v_tenant);

  select coalesce(sum(a.amount), 0) into v_usado
    from public.payment_allocations a where a.payment_id = v_pago;

  return query select v_usado, p_monto - v_usado;
end;
$$;

revoke all on function public.anotar_pago(uuid, numeric, date, text) from public, anon;
grant execute on function public.anotar_pago(uuid, numeric, date, text) to authenticated;


-- ----------------------------------------------------------------------------
-- 3. BORRARLO, SI SE EQUIVOCÓ
--
-- Un cero de más, o el alumno de al lado. Lo que ese pago cubría vuelve a deberse.
--
-- En la base no se borra: queda como rechazado, que no suma en ningún lado. Es plata,
-- y conviene que quede el rastro de lo que se anotó y se sacó.
--
-- Sólo los que anotó el profe. Después se reparte de nuevo: si el alumno tenía otra
-- plata a favor, puede cubrir lo que este pago soltó.
-- ----------------------------------------------------------------------------
create or replace function public.borrar_pago_anotado(p_pago_id uuid)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_pago public.payments;
begin
  select * into v_pago from public.payments where id = p_pago_id;

  if v_pago.id is null or v_pago.tenant_id not in (select public.my_tenant_ids()) then
    raise exception 'Ese pago no es de un espacio tuyo' using errcode = '42501';
  end if;
  if not v_pago.recorded_by_teacher then
    raise exception 'Ese pago lo avisó el alumno: no se puede borrar.';
  end if;
  if v_pago.status <> 'confirmed' then
    raise exception 'Ese pago ya estaba borrado';
  end if;

  delete from public.payment_allocations where payment_id = p_pago_id;
  update public.payments set status = 'rejected' where id = p_pago_id;

  perform public.asegurar_imputaciones(v_pago.tenant_id);
end;
$$;

revoke all on function public.borrar_pago_anotado(uuid) from public, anon;
grant execute on function public.borrar_pago_anotado(uuid) to authenticated;


-- ----------------------------------------------------------------------------
-- VERIFICACIÓN
--
-- Una fila: `anotados` en 0, porque todavía no se anotó ninguno, y las otras dos en
-- true.
-- ----------------------------------------------------------------------------
select (select count(*) from public.payments where recorded_by_teacher) as anotados,
       has_function_privilege('authenticated', 'public.anotar_pago(uuid, numeric, date, text)', 'execute') as puede_anotar,
       has_function_privilege('authenticated', 'public.borrar_pago_anotado(uuid)', 'execute') as puede_borrar;
