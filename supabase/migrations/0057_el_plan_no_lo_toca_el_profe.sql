-- ============================================================================
-- Migración 0057 — El plan no lo toca el profe
--
-- La política de la 0002 deja que el dueño edite la fila de su escuela, y RLS protege
-- FILAS, no COLUMNAS. En esa fila, además del nombre y el logo, están el plan y la fecha
-- de alta. Desde las pantallas no se podía, pero desde la consola del navegador sí: un
-- profe podía ponerse "estudio" sin pagar. Probado el 28/12/2026, y la base lo aceptaba.
--
-- La 0023 encontró el mismo problema con la ficha del alumno. Ahí se resolvió con una
-- función; acá alcanza con permisos por columna, porque lo que el dueño puede cambiar es
-- suyo sin condiciones.
--
-- ES UNA LISTA DE LO PERMITIDO y no de lo prohibido. Una columna que se agregue mañana a
-- `tenants` nace cerrada: para que el profe la edite hay que nombrarla.
--
-- No cambia quién puede: siguen mandando las políticas. El que no es dueño no edita nada.
-- ============================================================================

revoke update on public.tenants from anon, authenticated;
grant  update (name, avatar_url) on public.tenants to authenticated;

comment on column public.tenants.plan is
  'Lo cambia el servidor, nunca el profe (0057).';


-- ----------------------------------------------------------------------------
-- VERIFICACIÓN
--
-- Una fila. `nombre` y `logo` en true, y `otras_columnas` en 0: ninguna más se edita.
-- `planes_cambiados` es cuántas escuelas no están en la prueba. Hoy tiene que dar 0: si
-- no, alguien ya se lo cambió, y hay que mirar cuál.
-- ----------------------------------------------------------------------------
select has_column_privilege('authenticated', 'public.tenants', 'name', 'update')       as nombre,
       has_column_privilege('authenticated', 'public.tenants', 'avatar_url', 'update') as logo,
       (select count(*)
          from information_schema.columns c
         where c.table_schema = 'public' and c.table_name = 'tenants'
           and c.column_name not in ('name', 'avatar_url')
           and (has_column_privilege('authenticated', 'public.tenants', c.column_name, 'update')
             or has_column_privilege('anon', 'public.tenants', c.column_name, 'update'))) as otras_columnas,
       (select count(*) from public.tenants where plan <> 'trial')                     as planes_cambiados;
