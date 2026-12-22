-- ============================================================================
-- Migración 0048 — Cuánto salía la clase suelta
--
-- El alumno que paga la cuota ve cuánto ahorra este mes. Para decirle cuánto
-- LLEVA ahorrado hace falta saber cuánto salía la clase suelta en cada mes que
-- pagó, y eso no estaba en ningún lado: el grupo guarda el precio de hoy, y al
-- cambiarlo se pierde el anterior. Multiplicar las clases de marzo por el precio
-- de diciembre daría un número inventado.
--
-- LO QUE HACE: cada cuota anota, al nacer, el precio de la clase suelta de ese
-- momento. Es una columna al lado del monto, que ya se guardaba así por la misma
-- razón: lo que se cobró en marzo no cambia porque en abril suba el precio.
--
-- NO CAMBIA NADA DE LO QUE SE COBRA. La columna nueva no entra en ningún saldo.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. LA COLUMNA
-- ----------------------------------------------------------------------------
alter table public.charges
  add column if not exists session_price numeric(12,2);

comment on column public.charges.session_price is
  'Sólo en las cuotas mensuales: cuánto salía la clase suelta cuando se generó. Vacío si no se sabe. No forma parte de lo que se cobra.';


-- ----------------------------------------------------------------------------
-- 2. QUIÉN LA COMPLETA
--
-- Un trigger, y no una línea más en asegurar_cargos(). Por dos motivos. Una cuota
-- puede nacer por más de un camino —la tarea de la noche, el profesor que abre el
-- grupo, un cargo hecho desde la app— y así se completa venga de donde venga. Y
-- asegurar_cargos() es la función que crea deuda sola: cuanto menos se la toque,
-- mejor.
--
-- Corre con los permisos de quien inserta. No necesita más: el que puede crear un
-- cargo en un espacio ya puede leer los precios de sus grupos.
-- ----------------------------------------------------------------------------
create or replace function public.anotar_precio_de_la_clase()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Sólo las cuotas de un mes: ni los cargos por clase, ni el pago único, ni un
  -- cargo suelto que el profesor haya puesto a mano.
  if new.session_price is null
     and new.enrollment_id is not null
     and new.session_id is null
     and new.period ~ '^[0-9]{4}-[0-9]{2}$'
  then
    select g.price_per_session into new.session_price
      from public.enrollments e
      join public.groups g on g.id = e.group_id
     where e.id = new.enrollment_id
       and e.billing_mode = 'per_period';
  end if;
  return new;
end;
$$;

drop trigger if exists anotar_precio_de_la_clase on public.charges;
create trigger anotar_precio_de_la_clase
  before insert on public.charges
  for each row execute function public.anotar_precio_de_la_clase();


-- ----------------------------------------------------------------------------
-- 3. LAS CUOTAS QUE YA EXISTEN
--
-- Se completan las que se pueden saber, y ninguna más.
--
-- a) Si ese mes alguien del MISMO GRUPO pagó por clase, su cargo dice cuánto
--    salía. Si hubo más de un precio en el mes, va el que más se repite.
-- ----------------------------------------------------------------------------
with por_clase as (
  select s.group_id,
         to_char(s.date, 'YYYY-MM') as mes,
         mode() within group (order by c.amount) as precio
    from public.charges c
    join public.sessions s on s.id = c.session_id
   where c.status = 'active' and c.amount > 0
   group by 1, 2
)
update public.charges c
   set session_price = p.precio
  from public.enrollments e, por_clase p
 where e.id = c.enrollment_id
   and e.billing_mode = 'per_period'
   and p.group_id = e.group_id
   and p.mes = c.period
   and c.session_id is null
   and c.session_price is null;

-- b) Las de ESTE mes, con el precio de hoy, pero sólo si la cuota sigue valiendo
--    lo mismo que cuando se cobró. Si cambió, el de la clase pudo haber cambiado
--    también y ya no hay cómo saberlo.
update public.charges c
   set session_price = g.price_per_session
  from public.enrollments e
  join public.groups g on g.id = e.group_id
 where e.id = c.enrollment_id
   and e.billing_mode = 'per_period'
   and c.period = to_char(current_date, 'YYYY-MM')
   and c.session_id is null
   and c.amount = g.price_per_period
   and c.session_price is null;


-- ----------------------------------------------------------------------------
-- VERIFICACIÓN
--
-- Una fila por mes: cuántas cuotas hay y de cuántas se sabe el precio.
-- ----------------------------------------------------------------------------
select c.period                                          as mes,
       count(*)                                          as cuotas,
       count(c.session_price)                            as con_precio,
       count(*) - count(c.session_price)                 as sin_saber
  from public.charges c
  join public.enrollments e on e.id = c.enrollment_id and e.billing_mode = 'per_period'
 where c.period ~ '^[0-9]{4}-[0-9]{2}$' and c.status = 'active'
 group by 1
 order by 1;
