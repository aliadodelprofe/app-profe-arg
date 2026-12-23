// ============================================================================
// LAS PIEZAS DE UN FORMULARIO
//
// Los formularios del profe eran una columna de campos iguales, cada uno con su
// explicación en letra chica. En el de crear un grupo eran quince seguidos, y no
// había forma de saber cuánto faltaba ni qué se podía saltear.
//
// Acá va lo que los ordena: bloques con título, opciones que se explican solas y
// los dos botones siempre iguales. Los campos en sí —Texto, Selector, Campo—
// siguen en ui.tsx, porque los usa toda la app.
// ============================================================================
import type { ReactNode } from 'react';
import { Boton, BotonSecundario } from './ui';

// Una parte del formulario, con su título. El primero no lleva línea arriba.
export function Bloque({
  titulo,
  bajada,
  children,
}: {
  titulo?: string;
  bajada?: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 border-t border-linea py-6 first:border-0 first:pt-0">
      {titulo && (
        <div>
          <h3 className="text-lg font-bold leading-tight tracking-[-0.02em] text-tinta">{titulo}</h3>
          {bajada && <p className="mt-1 text-sm leading-snug text-tenue">{bajada}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

// Una pregunta que se contesta con botones. NO usa `Campo`: ese envuelve todo en un
// <label>, y tocar la explicación de abajo apretaba el primer botón.
export function Pregunta({
  etiqueta,
  ayuda,
  children,
}: {
  etiqueta: string;
  ayuda?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div role="group" aria-label={etiqueta} className="flex min-w-0 flex-col gap-2">
      <p className="text-sm font-medium text-tinta">{etiqueta}</p>
      {children}
      {ayuda && <p className="text-xs leading-relaxed text-tenue">{ayuda}</p>}
    </div>
  );
}

// ----------------------------------------------------------------------------
// ELEGIR UNA, SABIENDO QUÉ ES CADA UNA
//
// Las pastillas sirven cuando el nombre alcanza. "Regular", "Formación" y
// "Particular" no alcanzan: la explicación aparecía abajo y sólo de la elegida, así
// que para comparar había que tocarlas todas. Acá se leen antes de tocar.
// ----------------------------------------------------------------------------
export function Elegir<T extends string>({
  etiqueta,
  valor,
  opciones,
  alElegir,
}: {
  etiqueta: string;
  valor: T | null;           // en nulo, ninguna viene marcada
  opciones: { valor: T; titulo: string; detalle: string }[];
  alElegir: (v: T) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-tinta">{etiqueta}</p>
      <div role="radiogroup" aria-label={etiqueta} className="flex flex-col gap-2">
        {opciones.map((o) => {
          const elegida = o.valor === valor;
          return (
            <button
              key={o.valor}
              type="button"
              role="radio"
              aria-checked={elegida}
              onClick={() => alElegir(o.valor)}
              className={
                'flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left ring-1 ring-inset transition active:scale-[0.99] '
                + (elegida ? 'bg-acento-suave ring-acento/40' : 'bg-panel ring-linea hover:ring-acento/40')
              }
            >
              <span
                aria-hidden="true"
                className={
                  'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 '
                  + (elegida ? 'border-acento bg-acento text-sobre-acento' : 'border-tenue/40')
                }
              >
                {elegida && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" className="h-3 w-3">
                    <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold leading-snug text-tinta">{o.titulo}</span>
                <span className="plata mt-0.5 block text-sm leading-snug text-tenue">{o.detalle}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Lo que ya se agregó a una lista. Se toca para sacarlo.
export function Agregado({ children, alSacar }: { children: ReactNode; alSacar: () => void }) {
  return (
    <button
      type="button"
      onClick={alSacar}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-acento-suave px-3.5 text-sm font-semibold text-acento transition hover:brightness-[0.97] active:scale-[0.97]"
    >
      {children}
      <span aria-hidden="true" className="text-base leading-none">×</span>
      <span className="sr-only">, sacar</span>
    </button>
  );
}

// Un recuadro para lo que hay que saber antes de seguir. Celeste y no rojo: el rojo
// quiere decir vencido, y acá no hay nada mal.
export function Nota({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl bg-acento-suave px-4 py-3.5 text-sm leading-snug text-tinta">{children}</div>
  );
}

// Los dos botones del final. El que hace la cosa ocupa todo lo que puede.
export function Acciones({
  texto,
  haciendo,
  trabajando,
  deshabilitado = false,
  alCancelar,
}: {
  texto: string;
  haciendo: string;          // lo que dice mientras guarda
  trabajando: boolean;
  deshabilitado?: boolean;
  alCancelar?: () => void;
}) {
  return (
    <div className={'grid gap-2 pt-1 ' + (alCancelar ? 'grid-cols-[minmax(0,1fr)_auto]' : '')}>
      <Boton type="submit" disabled={trabajando || deshabilitado}>
        {trabajando ? haciendo : texto}
      </Boton>
      {alCancelar && (
        <BotonSecundario type="button" onClick={alCancelar}>Cancelar</BotonSecundario>
      )}
    </div>
  );
}
