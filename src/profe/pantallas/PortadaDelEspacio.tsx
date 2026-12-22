// ============================================================================
// EL ENCABEZADO DE LAS CINCO PESTAÑAS
//
// Hoy, Grupos, Cobros, Resumen y Mi escuela abren con la misma franja. Antes la
// tenía sólo Hoy, y al pasar a otra desaparecía: la pantalla entera saltaba
// para arriba y parecía que uno se había ido a otro lado.
//
// Vive en un archivo para que sean la misma de verdad. Con el alto igual en
// todas, al cambiar de pestaña lo único que se mueve es el título.
//
// La bajada es el nombre del espacio, así que es también la salida. Se toca el
// nombre y no el título: "Cobros" no lleva a ningún lado, el espacio sí.
//
// Adentro de un grupo y en la asistencia no va: ahí se entró a algo, y lo que
// hace falta arriba es cómo volver.
// ============================================================================
import type { ReactNode } from 'react';
import type { Espacio } from '../datos';
import { DondeEstoy, Portada } from '../../comun/ui';

export default function PortadaDelEspacio({
  titulo,
  espacio,
  alCambiarEspacio,
  derecha,
}: {
  titulo: string;
  espacio: Espacio;
  // Solo viene cuando el profesor tiene más de un espacio.
  alCambiarEspacio?: () => void;
  derecha?: ReactNode;
}) {
  return (
    <Portada
      titulo={titulo}
      bajada={<DondeEstoy nombre={espacio.name} alTocar={alCambiarEspacio} margen={false} />}
      derecha={derecha}
    />
  );
}
