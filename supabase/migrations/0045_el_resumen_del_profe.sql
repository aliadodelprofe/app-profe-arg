-- ============================================================================
-- Migración 0045 — El resumen del profesor
--
-- La app le contesta bien al profesor "¿quién me debe?" y "¿cuánto entró este
-- mes?". No le contesta "¿cómo viene mi negocio?", que es otra pregunta y se
-- hace una vez por semana, no todos los días.
--
-- Lo que falta no es la plata: eso ya vive en Cobros, en tres solapas. Lo que
-- falta es el otro costado, que hoy no existe en ninguna pantalla: cuántas
-- clases dio, cuánta gente le va, si entran o se van alumnos. Un profesor que
-- cobró lo mismo que el mes pasado dando seis clases más, o con cuatro alumnos
-- menos, está en otra situación — y la app no se lo dice.
--
-- ESTO NO RECALCULA LO COBRADO. A propósito. Ese número ya lo arma `traerCobros`
-- en el cliente, con su regla (la fecha de la transferencia cuando se sabe, la
-- de confirmación cuando no). Si lo calculara otra vez acá con un criterio
-- apenas distinto, dos pantallas de la misma app mostrarían dos totales para el
-- mismo mes, y el profesor dejaría de creerle a las dos. Las vistas de abajo
-- traen SOLO lo que no existe.
--
-- Todo sale por mes y por espacio, con `security_invoker` como el resto: cada
-- quien ve los meses de los espacios que ya puede ver, ni uno más.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- EL RESUMEN DEL MES
--
-- Una fila por espacio y por mes. El mes es texto 'YYYY-MM' porque es lo que
-- usa el cliente para agrupar y comparar, y porque ordena igual como texto que
-- como fecha.
--
-- La columna vertebral son los meses que EXISTEN en algún lado: si en marzo no
-- hubo clases pero entraron dos alumnos, marzo tiene que estar. Por eso la
-- unión de abajo pregunta por las cuatro fuentes y no por una.
-- ----------------------------------------------------------------------------
create or replace view public.tenant_month_summary
with (security_invoker = true) as
with meses as (
  select tenant_id, to_char(date, 'YYYY-MM') as mes
    from public.sessions
  union
  select tenant_id, to_char(start_date, 'YYYY-MM')
    from public.enrollments
  union
  select tenant_id, to_char(end_date, 'YYYY-MM')
    from public.enrollments
   where end_date is not null
  union
  select tenant_id, to_char(due_date, 'YYYY-MM')
    from public.charges
   where status = 'active' and due_date is not null
),

-- Las clases. Una clase cancelada no es una clase que no se dio: es una que se
-- suspendió, y el profesor quiere saber cuántas fueron. Van en columnas
-- separadas.
--
-- Y una clase programada para el jueves que viene no está dictada todavía. Sin
-- ese corte, el resumen del mes en curso le contaría al profesor clases que
-- todavía no dio, que es la misma mentira que la 0031 le sacó al alumno con
-- los cargos por vencer.
clases as (
  select
    s.tenant_id,
    to_char(s.date, 'YYYY-MM') as mes,
    count(*) filter (where s.status = 'scheduled' and s.date <= current_date) as dictadas,
    count(*) filter (where s.status = 'cancelled')                            as canceladas
  from public.sessions s
  group by 1, 2
),

-- El presentismo.
--
-- Se cuenta sobre las clases que YA PASARON y no sobre las marcadas: si el
-- profesor no tomó asistencia, esa clase no entra en el cálculo ni como
-- presente ni como ausente. Un espacio donde nadie marca nada muestra "sin
-- datos", que es la verdad, y no un 0% que diría que no fue nadie.
--
-- El justificado no cuenta para ningún lado. No es una falta del alumno ni una
-- asistencia, y meterlo en cualquiera de los dos lados ensucia el número.
asistencia as (
  select
    a.tenant_id,
    to_char(s.date, 'YYYY-MM') as mes,
    count(*) filter (where a.status = 'present') as presentes,
    count(*) filter (where a.status = 'absent')  as ausentes,
    count(*) filter (where a.status = 'excused') as justificados
  from public.attendance a
  join public.sessions s on s.id = a.session_id
  where s.status = 'scheduled' and s.date <= current_date
  group by 1, 2
),

-- La gente.
--
-- `altas` y `bajas` son del mes. `activos_al_cierre` es cuánta gente quedaba
-- inscripta al terminar ese mes — y para el mes en curso, cuánta queda HOY:
-- preguntar por el 31 de un mes que todavía no terminó daría un número del
-- futuro.
gente as (
  select
    m.tenant_id,
    m.mes,
    (select count(*) from public.enrollments e
      where e.tenant_id = m.tenant_id
        and to_char(e.start_date, 'YYYY-MM') = m.mes)                      as altas,
    (select count(*) from public.enrollments e
      where e.tenant_id = m.tenant_id
        and e.end_date is not null
        and to_char(e.end_date, 'YYYY-MM') = m.mes)                        as bajas,
    (select count(distinct e.student_id) from public.enrollments e
      where e.tenant_id = m.tenant_id
        and e.start_date <= least(
              (to_date(m.mes || '-01', 'YYYY-MM-DD') + interval '1 month - 1 day')::date,
              current_date)
        and (e.end_date is null or e.end_date > least(
              (to_date(m.mes || '-01', 'YYYY-MM-DD') + interval '1 month - 1 day')::date,
              current_date)))                                              as activos_al_cierre
  from meses m
),

-- LA TASA DE COBRO.
--
-- Es el único indicador de salud de verdad que se puede dar, y es el que no se
-- puede leer de ninguna pantalla de hoy. Cobrar $100.000 es una buena o una
-- mala noticia según si lo que venció fueron $110.000 o $200.000, y el total
-- del mes solo nunca dice cuál de las dos.
--
-- Se mide sobre lo que VENCIÓ en el mes, no sobre lo que se facturó: un cargo
-- que vence el mes que viene todavía no es plata que alguien deba. Es la misma
-- frontera de la 0031.
facturado as (
  select
    c.tenant_id,
    to_char(c.due_date, 'YYYY-MM') as mes,
    sum(c.amount) as vencio,
    sum(least(
      coalesce((select sum(a.amount) from public.payment_allocations a
                 where a.charge_id = c.id), 0::numeric),
      c.amount)) as entro
  from public.charges c
  where c.status = 'active' and c.due_date is not null
  group by 1, 2
)

select
  m.tenant_id,
  m.mes,
  coalesce(c.dictadas, 0)       as clases_dictadas,
  coalesce(c.canceladas, 0)     as clases_canceladas,
  coalesce(a.presentes, 0)      as presentes,
  coalesce(a.ausentes, 0)       as ausentes,
  coalesce(a.justificados, 0)   as justificados,
  g.altas,
  g.bajas,
  g.activos_al_cierre,
  coalesce(f.vencio, 0::numeric) as vencio,
  coalesce(f.entro,  0::numeric) as entro
from meses m
left join clases     c on c.tenant_id = m.tenant_id and c.mes = m.mes
left join asistencia a on a.tenant_id = m.tenant_id and a.mes = m.mes
left join gente      g on g.tenant_id = m.tenant_id and g.mes = m.mes
left join facturado  f on f.tenant_id = m.tenant_id and f.mes = m.mes;


-- ----------------------------------------------------------------------------
-- EL PRESENTISMO, GRUPO POR GRUPO
--
-- El promedio del espacio esconde justo lo que el profesor necesita ver. Un 78%
-- puede ser cuatro grupos parejos en 78, o tres en 90 y uno en 40 — y el que
-- está en 40 es un grupo que se le está yendo, que es una decisión a tomar
-- ahora y no cuando se vacíe.
-- ----------------------------------------------------------------------------
create or replace view public.tenant_group_attendance
with (security_invoker = true) as
select
  a.tenant_id,
  to_char(s.date, 'YYYY-MM') as mes,
  s.group_id,
  count(*) filter (where a.status = 'present') as presentes,
  count(*) filter (where a.status in ('present','absent')) as computadas
from public.attendance a
join public.sessions s on s.id = a.session_id
where s.status = 'scheduled' and s.date <= current_date
group by 1, 2, 3;


-- ----------------------------------------------------------------------------
-- VERIFICACIÓN
-- ----------------------------------------------------------------------------
do $$
declare
  n int;
begin
  select count(*) into n from public.tenant_month_summary;
  raise notice 'tenant_month_summary: % filas (meses x espacios visibles)', n;

  select count(*) into n from public.tenant_group_attendance;
  raise notice 'tenant_group_attendance: % filas', n;
end $$;
