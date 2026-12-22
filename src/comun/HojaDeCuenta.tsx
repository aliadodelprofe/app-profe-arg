// ============================================================================
// LA HOJA DE LA CUENTA
//
// Lo que es de la persona y no de la escuela, a un toque del encabezado: cambiar de
// escuela, pasar al otro lado de la app, cómo se ve y cerrar sesión.
//
// La usan el profe y el alumno. Es la misma para los dos porque muchos son las dos
// cosas, y al pasar de un lado al otro lo buscan en el mismo lugar.
// ============================================================================
import type { ReactNode } from 'react';
import { BotonSecundario, Hoja, SelectorDeTema } from './ui';

export default function HojaDeCuenta({
  titulo,
  arriba,
  children,
  nota,
  alSalir,
  alCerrar,
}: {
  titulo: string;
  arriba: ReactNode;         // quién sos
  children?: ReactNode;      // adónde se puede ir: `Caminos`
  nota?: ReactNode;
  alSalir: () => void;
  alCerrar: () => void;
}) {
  return (
    <Hoja titulo={titulo} alCerrar={alCerrar}>
      <div className="flex flex-col gap-6">
        {arriba}
        {children}
        <SelectorDeTema />
        {nota && <p className="text-sm leading-relaxed text-tenue">{nota}</p>}
        <BotonSecundario type="button" className="w-full" onClick={alSalir}>
          Cerrar sesión
        </BotonSecundario>
      </div>
    </Hoja>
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
