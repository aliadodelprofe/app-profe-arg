// ============================================================================
// LA HOJA DE LA CUENTA
//
// Lo que es de la persona y no de la escuela, a un toque del encabezado: cambiar de
// escuela, pasar al otro lado de la app, cómo se ve y cerrar sesión.
//
// La usan el profe y el alumno. Es la misma para los dos porque muchos son las dos
// cosas, y al pasar de un lado al otro lo buscan en el mismo lugar.
// ============================================================================
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Avatar, BotonSecundario, Hoja, SelectorDeTema } from './ui';
import { ConfirmarSalida } from './CerrarSesion';

export default function HojaDeCuenta({
  titulo,
  arriba,
  children,
  nota,
  alCerrar,
}: {
  titulo: string;
  arriba: ReactNode;         // quién sos
  children?: ReactNode;      // adónde se puede ir: `Caminos`
  nota?: ReactNode;
  alCerrar: () => void;
}) {
  const [saliendo, setSaliendo] = useState(false);

  // En lugar de la hoja y no encima: dos capas una arriba de la otra no se sabe cuál
  // se está cerrando. Si se arrepiente, vuelve a la hoja.
  if (saliendo) return <ConfirmarSalida alCancelar={() => setSaliendo(false)} />;

  return (
    <Hoja titulo={titulo} alCerrar={alCerrar}>
      <div className="flex flex-col gap-6">
        {arriba}
        {children}
        <SelectorDeTema />
        {nota && <p className="text-sm leading-relaxed text-tenue">{nota}</p>}
        <BotonSecundario type="button" className="w-full" onClick={() => setSaliendo(true)}>
          Cerrar sesión
        </BotonSecundario>
      </div>
    </Hoja>
  );
}

// ----------------------------------------------------------------------------
// EL BOTÓN QUE LA ABRE
//
// Arriba a la derecha, con la cara de uno y una flecha para abajo: es donde está en
// casi todas las apps, así que se encuentra sin que nadie lo explique. Antes era una
// pastilla celeste con palabras, pegada al nombre de la escuela, y parecía una etiqueta
// más y no algo que se toca.
//
// El profe ve el logo de su escuela, cuadrado, y el alumno su foto, redonda. El marco
// acompaña la forma.
// ----------------------------------------------------------------------------
export function BotonDeCuenta({
  nombre,
  foto,
  escuela = false,
  etiqueta,
  alTocar,
}: {
  nombre: string;
  foto?: string | null;
  escuela?: boolean;
  etiqueta: string;          // no se ve: es para quien usa lector de pantalla
  alTocar: () => void;
}) {
  return (
    <button
      type="button"
      onClick={alTocar}
      aria-label={etiqueta}
      aria-haspopup="dialog"
      className={
        'group flex shrink-0 items-center gap-1 bg-panel p-1 pr-2 shadow-apoyo ring-1 ring-inset ring-linea transition '
        + 'hover:shadow-flota hover:ring-acento/40 active:scale-[0.96] '
        + (escuela ? 'rounded-[0.875rem]' : 'rounded-full')
      }
    >
      <Avatar nombre={nombre} foto={foto} escuela={escuela} />
      <svg
        viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"
        className="h-4 w-4 text-tenue transition-colors group-hover:text-acento"
      >
        <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

// Un grupo de renglones que llevan a otro lado.
export function Caminos({ titulo, children }: { titulo?: string; children: ReactNode }) {
  return (
    <div>
      {titulo && <p className="mb-2 text-sm text-tenue">{titulo}</p>}
      <div className="divide-y divide-linea overflow-hidden rounded-2xl border border-linea">
        {children}
      </div>
    </div>
  );
}

export function Camino({
  titulo,
  detalle,
  antes,
  aca = false,
  alTocar,
}: {
  titulo: string;
  detalle?: string;
  antes?: ReactNode;         // el logo de una escuela
  aca?: boolean;             // es donde ya estás: se marca y no lleva a ningún lado
  alTocar?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={alTocar}
      disabled={aca}
      aria-current={aca || undefined}
      className={
        'flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors '
        + (aca ? 'bg-acento-suave' : 'hover:bg-acento-suave/40 active:bg-acento-suave')
      }
    >
      {antes}
      <span className="min-w-0 flex-1">
        <span className="block font-medium leading-snug text-tinta">{titulo}</span>
        {detalle && <span className="mt-0.5 block text-sm leading-snug text-tenue">{detalle}</span>}
      </span>
      {aca ? (
        <span className="shrink-0 text-sm font-semibold text-acento">estás acá</span>
      ) : (
        <svg
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"
          className="h-5 w-5 shrink-0 text-tenue"
        >
          <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}
