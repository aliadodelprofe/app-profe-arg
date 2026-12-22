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
import type { ReactNode } from 'react';
import { supabase } from '../../lib/supabase';
import { soyAlumnoDeAlguien } from '../datos';
import type { Espacio } from '../datos';
import { BotonSecundario, Hoja, SelectorDeTema, useCarga } from '../../comun/ui';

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
    <Hoja titulo="Mi cuenta" alCerrar={alCerrar}>
      <div className="flex flex-col gap-6">
        <p className="min-h-6 break-words leading-snug text-tenue">
          {yo.datos?.correo && (
            <>Entraste como <span className="font-medium text-tinta">{yo.datos.correo}</span></>
          )}
        </p>

        {(alCambiarEspacio || yo.datos?.esAlumno) && (
          <div className="divide-y divide-linea overflow-hidden rounded-2xl border border-linea">
            {alCambiarEspacio && (
              <Ir titulo="Cambiar de escuela" alTocar={alCambiarEspacio}>
                Ahora estás en {espacio.name}.
              </Ir>
            )}
            {yo.datos?.esAlumno && (
              <Ir titulo="Ir a mis clases" alTocar={() => { window.location.href = '/alumno'; }}>
                Las que tomás con otros profes, con esta misma cuenta.
              </Ir>
            )}
          </div>
        )}

        <SelectorDeTema />

        {yo.datos?.esAlumno === false && (
          <p className="text-sm leading-relaxed text-tenue">
            ¿También tomás clases? Pedile a tu profe que te anote con este correo y las vas a
            ver desde esta misma cuenta.
          </p>
        )}

        <BotonSecundario type="button" className="w-full" onClick={() => supabase.auth.signOut()}>
          Cerrar sesión
        </BotonSecundario>
      </div>
    </Hoja>
  );
}

function Ir({ titulo, alTocar, children }: { titulo: string; alTocar: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={alTocar}
      className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-acento-suave/40 active:bg-acento-suave"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-medium leading-snug text-tinta">{titulo}</span>
        <span className="mt-0.5 block text-sm leading-snug text-tenue">{children}</span>
      </span>
      <svg
        viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"
        className="h-5 w-5 shrink-0 text-tenue"
      >
        <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
