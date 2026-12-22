-- ============================================================================
-- Migración 0047 — En qué semana del mes vienen más
--
-- El resumen le dice al profesor cuánta gente viene y a qué grupos. No le dice
-- CUÁNDO aflojan, y hay un patrón que se repite en muchas escuelas: la primera
-- semana, con la cuota recién pagada, viene todo el mundo, y a fin de mes no.
-- Saberlo sirve para algo concreto: cuándo poner la clase especial.
--
-- POR QUÉ UNA VISTA Y NO CONTARLO EN LA APP. Habría que traer todas las
-- asistencias del espacio, una por alumno y por clase, y Supabase corta cada
-- respuesta en mil filas sin avisar. Un profesor con dos grupos las pasa en
-- menos de un año, y desde ahí el gráfico mentiría en silencio. Así viajan a lo
-- sumo cuatro filas por mes.
--
-- LAS SEMANAS SON 1-7, 8-14, 15-21 Y 22-FIN, y no "los primeros diez días". En
-- siete días corridos entra cada día de la semana una sola vez, así que las tres
-- primeras comparan exactamente las mismas clases. La última tiene hasta tres
-- días de más, y no importa: se mira el porcentaje y no la cantidad.
--
-- No toca ninguna tabla ni ningún dato: sólo agrega una forma de leerlos.
-- ============================================================================

create or replace view public.tenant_week_attendance
with (security_invoker = true) as
select
  a.tenant_id,
  to_char(s.date, 'YYYY-MM')                                      as mes,
  least((extract(day from s.date)::int - 1) / 7 + 1, 4)::smallint as semana,
  -- Las mismas reglas de la 0045: el justificado no suma ni resta, la clase
  -- cancelada no cuenta y la que todavía no pasó tampoco.
  count(*) filter (where a.status = 'present')             as presentes,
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
  select count(*) into n from public.tenant_week_attendance;
  raise notice 'tenant_week_attendance: % filas (semanas x meses x espacios)', n;
end $$;
