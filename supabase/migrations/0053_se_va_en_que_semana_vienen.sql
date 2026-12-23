-- ============================================================================
-- Migración 0053 — Se va "En qué momento del mes vienen"
--
-- El panel que decía en qué semana del mes viene más gente se sacó del Resumen. La
-- vista de la 0047 era sólo para eso, y nadie más la lee.
--
-- No toca ninguna tabla ni ningún dato: las asistencias siguen todas donde estaban. Si
-- algún día vuelve, alcanza con correr la 0047 de nuevo.
-- ============================================================================

drop view if exists public.tenant_week_attendance;


-- ----------------------------------------------------------------------------
-- VERIFICACIÓN
--
-- Una fila: `se_fue` en true, y las dos vistas que sí usa el Resumen en true.
-- ----------------------------------------------------------------------------
select to_regclass('public.tenant_week_attendance') is null      as se_fue,
       to_regclass('public.tenant_month_summary') is not null    as sigue_el_resumen,
       to_regclass('public.tenant_group_attendance') is not null as sigue_por_grupo;
