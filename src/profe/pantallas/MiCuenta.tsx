// ============================================================================
// MI CUENTA
//
// Lo que es de la persona y no de la escuela: con qué correo entró, cómo ve la app,
// a qué otro lado puede ir y cómo cierra sesión.
//
// Vivía al final de "Mi escuela", debajo de los datos y de los medios de pago. Para
// salir había que adivinar que estaba ahí y bajar hasta el fondo. Ahora se abre desde
// el encabezado, que es el mismo en las cinco pestañas: está siempre a la vista y a
// un toque, se esté donde se esté.
// ============================================================================
import { supabase } from '../../lib/supabase';
import { soyAlumnoDeAlguien } from '../datos';
import type { Espacio } from '../datos';
import { useCarga } from '../../comun/ui';
import HojaDeCuenta, { Camino, Caminos } from '../../comun/HojaDeCuenta';

export default function MiCuenta({
  espacio,
  alCambiarEspacio,
  alCerrar,
}: {
  espacio: Espacio;
  // Solo viene cuando el profesor tiene más de una escuela.
  alCambiarEspacio?: () => void;
  alCerrar: () => void;
}) {
  // Casi todos los profes siguen tomando clases con otros. Si esta persona además es
  // alumna en algún lado, acá está la puerta, con la misma cuenta. Si esto falla no se
  // muestra nada: no puede ser lo que impida cerrar sesión.
  const yo = useCarga(async () => {
    const { data } = await supabase.auth.getSession();
    const usuario = data.session?.user;
    return {
      correo: usuario?.email ?? '',
      esAlumno: usuario ? await soyAlumnoDeAlguien(usuario.id).catch(() => null) : null,
    };
  }, []);

  return (
    <HojaDeCuenta
      titulo="Mi cuenta"
      alSalir={() => supabase.auth.signOut()}
      alCerrar={alCerrar}
      arriba={
        <p className="min-h-6 break-words leading-snug text-tenue">
          {yo.datos?.correo && (
            <>Entraste como <span className="font-medium text-tinta">{yo.datos.correo}</span></>
          )}
        </p>
      }
      nota={yo.datos?.esAlumno === false && (
        '¿También tomás clases? Pedile a tu profe que te anote con este correo y las vas a '
        + 'ver desde esta misma cuenta.'
      )}
    >
      {(alCambiarEspacio || yo.datos?.esAlumno) && (
        <Caminos>
          {alCambiarEspacio && (
            <Camino
              titulo="Cambiar de escuela" detalle={`Ahora estás en ${espacio.name}.`}
              alTocar={alCambiarEspacio}
            />
          )}
          {yo.datos?.esAlumno && (
            <Camino
              titulo="Ir a mis clases"
              detalle="Las que tomás con otros profes, con esta misma cuenta."
              alTocar={() => { window.location.href = '/alumno'; }}
            />
          )}
        </Caminos>
      )}
    </HojaDeCuenta>
  );
}
