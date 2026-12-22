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

// El título de una parte de la pantalla. Sin la línea que lleva `Seccion`: abajo
// viene un panel, que ya tiene su borde, y las dos cosas juntas se pisaban.
export function Rotulo({
  children,
  acotacion,
  primero = false,
}: {
  children: ReactNode;
  acotacion?: ReactNode;
  primero?: boolean;
}) {
  return (
    <div className={'mb-3 flex items-baseline justify-between gap-3' + (primero ? '' : ' mt-9')}>
      <h2 className="text-lg font-bold tracking-[-0.02em] text-tinta">{children}</h2>
      {acotacion && <span className="plata shrink-0 text-sm font-medium text-tenue">{acotacion}</span>}
    </div>
  );
}

// Una lista de renglones adentro de un panel, con su título.
export function PanelDeLista({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <Rotulo>{titulo}</Rotulo>
      <Lista enPanel>{children}</Lista>
    </section>
  );
}

// ----------------------------------------------------------------------------
// LA PLATA DE HOY
//
// Un total y de quién es. Antes era sólo el número: "Quién te debe" y abajo
// "$36.000 · 2 alumnos", que contesta cuánto y no quién. Los primeros tres
// nombres alcanzan casi siempre, y si no, la tarjeta entera lleva a Cobros.
// ----------------------------------------------------------------------------
const TRES = 3;

export function TarjetaPlata({
  valor,
  al,
  tono,
  gente,
  alTocar,
}: {
  valor: string;
  al: string;
  tono: 'alerta' | 'espera';
  gente: { id: string; nombre: string; foto?: string | null; valor: string }[];
  alTocar: () => void;
}) {
  const color = tono === 'alerta' ? 'text-alerta' : 'text-espera';
  const resto = gente.length - TRES;
  return (
    <button
      type="button"
      onClick={alTocar}
      className={
        claseTarjeta + ' group block w-full overflow-hidden text-left transition duration-200 '
        + 'hover:-translate-y-0.5 hover:shadow-flota active:translate-y-0 active:scale-[0.99]'
      }
    >
      <span className="flex items-center justify-between gap-4 px-5 pb-4 pt-5">
        <span className="min-w-0">
          <span className={'plata block text-4xl font-bold leading-none tracking-[-0.035em] ' + color}>{valor}</span>
          <span className="mt-2 block text-[0.9375rem] leading-snug text-tenue">{al}</span>
        </span>
        <svg
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"
          className="h-5 w-5 shrink-0 text-acento transition-transform duration-200 group-hover:translate-x-1"
        >
          <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="block border-t border-linea px-5 py-2">
        {gente.slice(0, TRES).map((p) => (
          <span key={p.id} className="flex items-center gap-3 py-2">
            <Avatar nombre={p.nombre} foto={p.foto} tam="chico" />
            <span className="min-w-0 flex-1 truncate font-medium text-tinta">{p.nombre}</span>
            <span className="plata shrink-0 text-[0.9375rem] font-semibold text-tinta">{p.valor}</span>
          </span>
        ))}
        {resto > 0 && (
          <span className="block py-2 text-sm font-semibold text-acento">
            y {resto} más
          </span>
        )}
      </span>
    </button>
  );
}

// ----------------------------------------------------------------------------
// UN GRUPO
//
// La hojita dice cuándo es, que es como un profe nombra a sus grupos: "el de los
// martes". Es la misma de la clase de hoy, así que se reconoce sin aprender nada.
//
// Y abajo cuánta gente tiene, contra el cupo. Cada número lleva su palabra: decía
// "6 de 15" y no se entendía de qué. Cuando se llena lo dice, porque es el dato
// que se viene a buscar, y es una buena noticia.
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
  const lleno = alumnos !== null && cupo ? alumnos >= cupo : false;
  return (
    <button
      type="button"
      onClick={alTocar}
      className={
        claseTarjeta + ' group block w-full p-4 text-left transition duration-200 '
        + 'hover:-translate-y-0.5 hover:shadow-flota active:translate-y-0 active:scale-[0.99] sm:p-5'
      }
    >
      <span className="flex items-center gap-4">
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
      </span>

      <svg
        viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"
        className="h-5 w-5 shrink-0 text-acento transition-transform duration-200 group-hover:translate-x-1"
      >
        <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      </span>

      {/* A todo el ancho y no al lado de la hojita: ahí, en el celular, cada texto
          se partía en dos renglones. */}
      {alumnos !== null && (
        <span className="mt-4 block">
          <span className="flex min-h-6 items-center justify-between gap-3 text-sm">
            <span className="plata font-semibold text-tinta">
              {alumnos} {alumnos === 1 ? 'alumno' : 'alumnos'}
            </span>
            {cupo ? (
              lleno ? (
                <span className="flex items-center gap-1 rounded-full bg-acento-suave py-0.5 pl-2 pr-2.5 text-xs font-semibold text-acento">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true" className="h-3 w-3">
                    <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  Cupo completo
                </span>
              ) : (
                <span className="plata text-tenue">cupo máximo {cupo}</span>
              )
            ) : null}
          </span>
          {cupo ? (
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-linea" aria-hidden="true">
              <span
                className={'block h-full rounded-full ' + (apagada ? 'bg-tenue/40' : 'bg-acento')}
                style={{ width: `${Math.min((alumnos / cupo) * 100, 100)}%` }}
              />
            </span>
          ) : null}
        </span>
      )}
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
