-- ============================================================================
-- Migración 0049 — La limpieza de fotos se enciende
--
-- ESTA BORRA ARCHIVOS DE VERDAD, y eso no se deshace. Los borra la tarea de la
-- noche (07:00 UTC, 4 de la mañana en Buenos Aires), no esta migración.
--
-- La 0041 dejó la tarea mirando sin tocar nada. En 54 noches anotó cinco archivos
-- y ninguno más: cuatro fotos viejas de una cuenta de prueba y un logo. Es lo que
-- se esperaba, así que se puede encender.
--
-- ANTES HAY QUE CORREGIRLE DOS COSAS. Mirando no hacían daño; borrando, sí.
--
-- 1. "SIETE NOCHES SEGUIDAS" NO ERAN SEGUIDAS. La cuenta sólo subía. Una foto que
--    estuvo suelta siete noches y después se volvió a usar quedaba anotada para
--    siempre, y el borrado miraba la anotación y no si seguía suelta: se la
--    llevaba puesta EN USO. Pasa si alguien guarda su perfil desde una pestaña
--    vieja, que todavía tiene la dirección de la foto anterior. Ahora, la que una
--    noche no aparece suelta sale del cuaderno y la cuenta empieza de nuevo.
--
-- 2. UN BORRADO QUE FALLABA NO SE REINTENTABA. Se marcaba como borrado al PEDIRLO,
--    y no se volvía a pedir aunque el archivo siguiera ahí. Ahora, si a la noche
--    siguiente el archivo todavía existe, la marca se saca y se pide otra vez.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. LA TAREA, CORREGIDA
--
-- Es la de la 0041 con tres cambios, marcados abajo. Va entera porque
-- `create or replace function` no sabe cambiar una línea.
-- ----------------------------------------------------------------------------
create or replace function public.limpiar_archivos_sueltos(p_borrar boolean default false)
returns table (encontrados int, pedidos int)
language plpgsql
set search_path = public
as $$
declare
  TANDA   constant int := 50;
  GRACIA  constant interval := interval '7 days';
  v_url   text;
  v_clave text;
  v_o     record;
  v_encontrados int := 0;
  v_pedidos     int := 0;
begin
  with sueltos as (
    select o.bucket_id, o.name
      from storage.objects o
     where o.bucket_id in ('avatares', 'logos')
       and o.created_at < now() - GRACIA
       and not exists (
         select 1 from public.tenants t
          where t.avatar_url is not null and t.avatar_url like '%' || o.name
       )
       and not exists (
         select 1 from public.students s
          where s.avatar_url is not null and s.avatar_url like '%' || o.name
       )
  ), anotados as (
    insert into public.archivos_sueltos (bucket, nombre)
    select bucket_id, name from sueltos
    on conflict (bucket, nombre) do update
      set ultima_vez = now(),
          veces = public.archivos_sueltos.veces + 1,
          -- CAMBIO 1. Si estaba pedido y sigue en el depósito, no se borró.
          borrado_en = null
    returning 1
  )
  select count(*) into v_encontrados from anotados;

  -- CAMBIO 2. Lo que esta noche no apareció suelto, afuera: o se volvió a usar, o
  -- ya no existe. Las que se borraron se quedan, como registro.
  delete from public.archivos_sueltos
   where borrado_en is null and ultima_vez < now();

  if not p_borrar then
    return query select v_encontrados, 0;
    return;
  end if;

  select decrypted_secret into v_url
    from vault.decrypted_secrets where name = 'proyecto_url';
  select decrypted_secret into v_clave
    from vault.decrypted_secrets where name = 'service_role_key';

  if v_url is null or v_clave is null then
    raise exception
      'Faltan los secretos proyecto_url y/o service_role_key en Vault. Ver la migración 0020.';
  end if;

  for v_o in
    select a.bucket, a.nombre
      from public.archivos_sueltos a
     where a.borrado_en is null
       and a.veces >= 7
       -- CAMBIO 3. Suelta ESTA noche. El cambio 2 ya lo garantiza; se repite acá
       -- porque es la única condición que, si faltara, borra la foto de alguien.
       and a.ultima_vez = now()
     order by a.primera_vez
     limit TANDA
  loop
    perform net.http_delete(
      url := v_url || '/storage/v1/object/' || v_o.bucket || '/' || v_o.nombre,
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || v_clave,
        'apikey', v_clave
      )
    );
    update public.archivos_sueltos
       set borrado_en = now()
     where bucket = v_o.bucket and nombre = v_o.nombre;
    v_pedidos := v_pedidos + 1;
  end loop;

  return query select v_encontrados, v_pedidos;
end;
$$;

-- `create or replace` conserva los permisos, y ya estaban cerrados (0042). Se
-- repite porque ahora la función borra: no puede depender de que nadie los tocara.
revoke all     on function public.limpiar_archivos_sueltos(boolean) from public;
revoke execute on function public.limpiar_archivos_sueltos(boolean) from anon, authenticated;

comment on table public.archivos_sueltos is
  'Archivos del depósito que ninguna fila referencia. Se borran a las siete '
  'noches seguidas de estar sueltos. borrado_en es cuándo se pidió.';


-- ----------------------------------------------------------------------------
-- 2. ENCENDERLA
--
-- El mismo horario, ahora con `true`. Para volver al modo de mirar, este mismo
-- bloque sin el `true`.
-- ----------------------------------------------------------------------------
select cron.unschedule('limpiar-archivos-sueltos')
 where exists (select 1 from cron.job where jobname = 'limpiar-archivos-sueltos');

select cron.schedule(
  'limpiar-archivos-sueltos',
  '0 7 * * *',
  $$ select public.limpiar_archivos_sueltos(true) $$
);


-- ----------------------------------------------------------------------------
-- VERIFICACIÓN — lo que se va a borrar la próxima noche
--
-- `en_uso` tiene que decir false en todas. Si alguna dijera true, igual no se
-- borra: esa noche no va a aparecer suelta.
-- ----------------------------------------------------------------------------
select a.bucket, a.nombre, a.veces as noches,
       exists (select 1 from public.tenants t  where t.avatar_url like '%' || a.nombre)
    or exists (select 1 from public.students s where s.avatar_url like '%' || a.nombre) as en_uso
  from public.archivos_sueltos a
 where a.borrado_en is null and a.veces >= 6
 order by a.primera_vez;
