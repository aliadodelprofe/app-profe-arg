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
// Arriba a la derecha, siempre en el mismo lugar, el logo de la escuela: abre "Mi
// cuenta", donde se cambia de escuela y se cierra sesión.
//
// Adentro de un grupo y en la asistencia no va: ahí se entró a algo, y lo que
// hace falta arriba es cómo volver.
// ============================================================================
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Espacio } from '../datos';
import { Portada } from '../../comun/ui';
import { BotonDeCuenta } from '../../comun/HojaDeCuenta';
import MiCuenta from './MiCuenta';

export default function PortadaDelEspacio({
  titulo,
  espacio,
  alCambiarEspacio,
  derecha,
  conCarpeta,
}: {
  titulo: string;
  conCarpeta?: boolean;      // abajo van las pestañas de una carpeta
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
        bajada={espacio.name}
        conCarpeta={conCarpeta}
        derecha={
          <div className="flex items-center gap-2.5">
            {derecha}
            <BotonDeCuenta
              nombre={espacio.name} foto={espacio.avatar_url} escuela
              etiqueta="Mi cuenta: cambiar de escuela o cerrar sesión"
              alTocar={() => setEnMiCuenta(true)}
            />
          </div>
        }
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
