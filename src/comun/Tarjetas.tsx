// ============================================================================
// LAS TARJETAS DE GRUPOS Y COBROS
//
// La app había dejado de usar tarjetas (ver "La Tarjeta se fue" en ui.tsx)
// porque diez cajas iguales, una abajo de la otra, son una grilla de jaulas. Lo
// que vuelve no es aquello. Va en tarjeta lo que es UNA COSA que se abre o se
// resuelve: un grupo, una transferencia. Lo que se compara entre sí —quién debe,
// quién pagó— sigue siendo una lista de renglones, pero adentro de un panel.
//
// No saben nada de la base: reciben texto y números. Por eso las usa también la
// portada de entrada, y lo que se muestra ahí es exactamente lo de adentro.
// ============================================================================
import type { ReactNode } from 'react';
import { Avatar, Hojita, Lista } from './ui';

const claseTarjeta = 'rounded-2xl bg-panel shadow-apoyo';

// Un bloque blanco con aire. El número grande de cada solapa de Cobros va acá.
export function Panel({ children }: { children: ReactNode }) {
  return <div className={claseTarjeta + ' anim-aparecer p-5'}>{children}</div>;
}

// Una lista de renglones adentro de un panel. El título es opcional.
export function PanelDeLista({ titulo, children }: { titulo?: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      {titulo && (
        <h2 className="mb-3 text-lg font-bold tracking-[-0.02em] text-tinta">{titulo}</h2>
      )}
      <Lista enPanel>{children}</Lista>
    </section>
  );
}

// ----------------------------------------------------------------------------
// UN GRUPO
//
// La hojita dice cuándo es, que es como un profe nombra a sus grupos: "el de los
// martes". Es la misma de la clase de hoy, así que se reconoce sin aprender nada.
//
// Y abajo cuánta gente tiene. Antes la tarjeta mostraba el cupo y no cuántos
// había, que es la mitad del dato: "cupo 12" no dice si entra alguien más.
// ----------------------------------------------------------------------------
export function TarjetaGrupo({
  nombre,
  dias,
  hora,
  horario,
  detalle,
  alumnos,
  cupo,
  nota,
  apagada = false,
  alTocar,
}: {
  nombre: string;
  dias: string | null;       // "mar", "mar · jue"; null si no tiene día fijo
  hora: string | null;       // null si no tiene, o si cambia según el día
  horario?: string | null;   // escrito entero, si la hojita no alcanza a decirlo
  detalle?: string | null;
  alumnos: number | null;    // null mientras no se sabe
  cupo?: number | null;
  nota?: string | null;
  apagada?: boolean;
  alTocar: () => void;
}) {
  return (
    <button
      type="button"
      onClick={alTocar}
      className={
        claseTarjeta + ' group flex w-full items-center gap-4 p-4 text-left transition duration-200 '
        + 'hover:-translate-y-0.5 hover:shadow-flota active:translate-y-0 active:scale-[0.99] sm:p-5'
      }
    >
      <Hojita arriba={dias ?? 'fechas'} apagada={apagada}>
        {dias === null ? (
          <span className="text-sm">sueltas</span>
        ) : hora ? (
          <span className="text-[1.375rem] tracking-[-0.04em]">{hora}</span>
        ) : (
          <span className="text-xs font-semibold leading-tight">varios horarios</span>
        )}
      </Hojita>

      <span className="min-w-0 flex-1">
        <span
          className={
            'line-clamp-2 text-lg font-bold leading-tight tracking-[-0.02em] '
            + (apagada ? 'text-tenue' : 'text-tinta')
          }
        >
          {nombre}
        </span>
        {horario && (
          <span className="plata mt-1 block text-sm font-medium leading-snug text-tinta">{horario}</span>
        )}
        {detalle && (
          <span className="mt-0.5 line-clamp-2 text-sm leading-snug text-tenue">{detalle}</span>
        )}
        {nota && <span className="mt-0.5 block text-sm leading-snug text-tenue">{nota}</span>}

        {alumnos !== null && (
          <span className="mt-2.5 flex items-center gap-3">
            {cupo ? (
              <span className="h-1.5 max-w-40 flex-1 overflow-hidden rounded-full bg-linea" aria-hidden="true">
                <span
                  className={'block h-full rounded-full ' + (apagada ? 'bg-tenue/40' : 'bg-acento')}
                  style={{ width: `${Math.min((alumnos / cupo) * 100, 100)}%` }}
                />
              </span>
            ) : null}
            <span className="plata shrink-0 text-sm font-semibold text-tinta">
              {cupo ? `${alumnos} de ${cupo}` : `${alumnos} ${alumnos === 1 ? 'alumno' : 'alumnos'}`}
            </span>
          </span>
        )}
      </span>

      <svg
        viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"
        className="h-5 w-5 shrink-0 text-acento transition-transform duration-200 group-hover:translate-x-1"
      >
        <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

// ----------------------------------------------------------------------------
// UNA TRANSFERENCIA PARA CONFIRMAR
//
// Va en tarjeta porque cada una es una decisión: se mira el comprobante y se
// resuelve. Los botones ocupan todo el ancho, abajo, donde llega el pulgar.
// ----------------------------------------------------------------------------
export function TarjetaPago({
  nombre,
  foto,
  detalle,
  monto,
  nota,
  comprobante,
  acciones,
}: {
  nombre: string;
  foto?: string | null;
  detalle: string;
  monto: string;
  nota?: string | null;
  comprobante: ReactNode;
  acciones: ReactNode;
}) {
  return (
    <article className={claseTarjeta + ' p-4'}>
      <div className="flex items-center gap-3.5">
        <Avatar nombre={nombre} foto={foto} tam="medio" />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-lg font-bold leading-tight tracking-[-0.02em] text-tinta">{nombre}</p>
          <p className="mt-0.5 text-sm leading-snug text-tenue">{detalle}</p>
        </div>
        <p className="plata shrink-0 text-xl font-bold tracking-[-0.025em] text-tinta">{monto}</p>
      </div>
      {nota && (
        <p className="mt-3 rounded-xl bg-fondo px-3.5 py-2.5 text-sm leading-snug text-tinta">{nota}</p>
      )}
      <div className="mt-3 text-sm text-tenue">{comprobante}</div>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-2">{acciones}</div>
    </article>
  );
}

// El enlace al comprobante, con forma de botón: es lo que hay que mirar antes de
// confirmar, y subrayado en chiquito se pasaba por alto.
export const claseComprobante =
  'inline-flex min-h-9 items-center gap-1.5 rounded-full bg-acento-suave px-3.5 text-sm font-semibold '
  + 'text-acento transition hover:brightness-[0.97] active:scale-[0.98]';

export function IconoComprobante() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="h-4 w-4">
      <path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
