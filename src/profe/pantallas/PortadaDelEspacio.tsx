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
// La bajada es el nombre de la escuela, y al lado va "Mi cuenta": ahí se cambia de
// escuela y se cierra sesión. Antes decía "Cambiar", y sólo si tenías más de una, así
// que quien tenía una sola no encontraba por dónde salir.
//
// Adentro de un grupo y en la asistencia no va: ahí se entró a algo, y lo que
// hace falta arriba es cómo volver.
// ============================================================================
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Espacio } from '../datos';
import { DondeEstoy, Portada } from '../../comun/ui';
import MiCuenta from './MiCuenta';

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
  const [enMiCuenta, setEnMiCuenta] = useState(false);
  return (
    <>
      <Portada
        titulo={titulo}
        bajada={<DondeEstoy nombre={espacio.name} accion="Mi cuenta" alTocar={() => setEnMiCuenta(true)} />}
        derecha={derecha}
      />
      {enMiCuenta && (
        <MiCuenta
          espacio={espacio}
          alCambiarEspacio={alCambiarEspacio}
          alCerrar={() => setEnMiCuenta(false)}
        />
      )}
    </>
  );
}
