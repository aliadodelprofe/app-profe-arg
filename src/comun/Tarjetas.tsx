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
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Avatar, Lista, Medidor, Selector } from './ui';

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

// ----------------------------------------------------------------------------
// QUÉ PERÍODO SE ESTÁ MIRANDO
//
// Suelto y arriba de todo, nunca adentro de un panel. Estaba en el de los
// ingresos, y ahí parecía que cambiaba sólo ese número cuando cambia la pantalla
// entera. Lo que manda sobre todo va afuera de todo.
//
// Y queda pegado arriba al bajar: en el presentismo por grupo, que está tres
// paneles más abajo, seguía haciendo falta saber de qué mes se hablaba. En
// computadora se corre para no quedar tapado por la barra de secciones.
//
// EL AÑO VA APARTE DEL MES. En una sola lista, a los dos años son veinticuatro
// renglones para encontrar "diciembre", y hay dos. Mirando todos los años no hay
// mes que elegir: sin `children`, ese selector no se dibuja.
// ----------------------------------------------------------------------------
type Eleccion = { valor: string; alElegir: (v: string) => void; children: ReactNode };

export function ElegirPeriodo({
  valor,
  alElegir,
  children,
  anio,
  enHoja = false,
}: Eleccion & {
  anio?: Eleccion;
  // Adentro de la hoja de una carpeta. Ahí lo de "afuera de todo" ya no corre: la hoja
  // ES la pantalla de esa pestaña. Y no queda pegado, porque la hoja es corta.
  enHoja?: boolean;
}) {
  return (
    <div
      className={enHoja
        ? 'mb-5'
        : 'sticky top-0 z-20 -mx-5 mb-2 bg-fondo/90 px-5 py-2 backdrop-blur-md sm:top-14'}
    >
      <div className="flex items-center gap-2">
        <span className="mr-1 shrink-0 text-sm font-semibold text-tinta">Período</span>
        {anio && (
          <div className={children ? 'w-24 shrink-0' : 'min-w-0 flex-1'}>
            <Selector
              aria-label="Año" value={anio.valor} className="font-semibold"
              onChange={(e) => anio.alElegir(e.target.value)}
            >
              {anio.children}
            </Selector>
          </div>
        )}
        {children && (
          <div className="min-w-0 flex-1">
            <Selector
              aria-label="Mes" value={valor} className="font-semibold"
              onChange={(e) => alElegir(e.target.value)}
            >
              {children}
            </Selector>
          </div>
        )}
      </div>
    </div>
  );
}

// Una lista con cuánto va arriba, en la misma tarjeta. La de tomar asistencia.
export function PanelConAvance({ avance, children }: { avance: ReactNode; children: ReactNode }) {
  return (
    <div className={claseTarjeta + ' overflow-hidden'}>
      <div className="border-b border-linea px-5 pb-5 pt-4">{avance}</div>
      <Lista enHoja>{children}</Lista>
    </div>
  );
}

// ----------------------------------------------------------------------------
// CUÁNTO VA Y CUÁNTO FALTA
//
// La barra de la asistencia. Cada número lleva su palabra: decía "6 de 15" y no se
// entendía de qué. Cuando se completa lo dice, porque es el dato que se viene a buscar.
// ----------------------------------------------------------------------------
export function Avance({
  va,
  falta,
  listo,
  parte,
}: {
  va: string;
  falta?: string;            // lo de la derecha mientras no se completa
  listo?: string | null;     // lo que dice cuando se completó
  parte?: number | null;     // de 0 a 1; sin esto no hay barra
}) {
  return (
    <span className="block">
      <span className="flex min-h-6 items-center justify-between gap-3 text-sm">
        <span className="plata font-semibold text-tinta">{va}</span>
        {listo ? (
          <span className="flex items-center gap-1 rounded-full bg-acento-suave py-0.5 pl-2 pr-2.5 text-xs font-semibold text-acento">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true" className="h-3 w-3">
              <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {listo}
          </span>
        ) : falta ? (
          <span className="plata text-tenue">{falta}</span>
        ) : null}
      </span>
      {parte !== undefined && parte !== null && (
        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-linea" aria-hidden="true">
          <span
            className="block h-full rounded-full bg-acento transition-[width] duration-300"
            style={{ width: `${Math.min(parte * 100, 100)}%` }}
          />
        </span>
      )}
    </span>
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
// LAS CLASES DE UN MES, QUE SE ABREN Y SE CIERRAN
//
// Doce renglones corridos son una pared. El primer mes viene abierto, que es el que se
// vino a mirar, y los demás son un renglón cada uno que dice cuántas hay adentro. Así la
// lista mide lo mismo en marzo que en diciembre.
//
// Va adentro de `Partes`, que pone la línea entre un mes y el otro.
// ----------------------------------------------------------------------------
export function MesPlegable({
  mes,
  cuantas,
  abiertoAlPrincipio = false,
  children,
}: {
  mes: string;               // ya escrito: "octubre", "enero 2027"
  cuantas: number;
  abiertoAlPrincipio?: boolean;
  children: ReactNode;
}) {
  const [abierto, setAbierto] = useState(abiertoAlPrincipio);
  return (
    <section>
      <button
        type="button"
        aria-expanded={abierto}
        onClick={() => setAbierto((x) => !x)}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-acento-suave/40 active:bg-acento-suave"
      >
        <span className="text-lg font-bold leading-tight tracking-[-0.02em] text-tinta">
          <span className="inline-block first-letter:uppercase">{mes}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2.5">
          <span className="plata text-sm font-medium text-tenue">
            {cuantas} {cuantas === 1 ? 'clase' : 'clases'}
          </span>
          <svg
            viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"
            className={'h-5 w-5 text-acento transition-transform duration-200 ' + (abierto ? 'rotate-180' : '')}
          >
            <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>
      {abierto && <div className="anim-aparecer -mt-1 pb-1"><Lista enHoja>{children}</Lista></div>}
    </section>
  );
}

// ----------------------------------------------------------------------------
// LA CLASE QUE TOCA, arriba de los meses
//
// Es un renglón como los otros, con su título en petróleo y cuánto falta. Fue una
// tarjeta celeste, y adentro de la hoja —que está sobre celeste— eran tres cajas una
// adentro de la otra. La distinguen el lugar, el título y la negrita.
// ----------------------------------------------------------------------------
export function LaQueToca({
  titulo,
  cuando,
  children,
  accion,
}: {
  titulo: string;
  cuando?: string | null;
  children: ReactNode;       // sus renglones
  accion?: ReactNode;
}) {
  return (
    <section>
      <div className="flex items-baseline justify-between gap-3 px-5">
        <h2 className="text-lg font-bold leading-tight tracking-[-0.02em] text-acento">{titulo}</h2>
        {cuando && <span className="plata shrink-0 text-sm font-medium text-tenue">{cuando}</span>}
      </div>
      <Lista enHoja>{children}</Lista>
      {accion && <div className="grid px-5 pb-5 pt-1">{accion}</div>}
    </section>
  );
}

// ----------------------------------------------------------------------------
// CUÁNTO LLEVA DE CADA DISCIPLINA
//
// LA BARRA ES UNA PARTE DEL TOTAL, Y LO DICE. Antes medía contra la disciplina
// más tomada, sin aclararlo: se leía como un avance hacia una meta que nadie puso,
// y con una sola estaba siempre llena. Ahora arriba dice qué se reparte y al lado
// va el porcentaje. Con una sola no hay nada que repartir, así que no hay barra.
// ----------------------------------------------------------------------------
export function PanelDeDisciplinas({
  filas,
}: {
  filas: { nombre: string; cuantas: number; cuando: string }[];
}) {
  const total = filas.reduce((s, f) => s + f.cuantas, 0);
  const varias = filas.length > 1;
  const clases = (n: number) => `${n} ${n === 1 ? 'clase' : 'clases'}`;
  return (
    <Panel>
      {varias && (
        <p className="mb-2 text-sm leading-snug text-tenue">
          Así se reparten las {clases(total)} que tomaste.
        </p>
      )}
      <div className="divide-y divide-linea">
        {filas.map((f) => {
          const parte = (f.cuantas / total) * 100;
          return (
            <div key={f.nombre} className="py-3 first:pt-0 last:pb-0">
              {varias ? (
                <Medidor
                  titulo={f.nombre}
                  derecha={`${clases(f.cuantas)} · ${Math.round(parte)}%`}
                  porcentaje={parte}
                />
              ) : (
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 text-lg font-bold leading-tight tracking-[-0.02em] text-tinta">
                    {f.nombre}
                  </span>
                  <span className="plata shrink-0 font-semibold text-tinta">{clases(f.cuantas)}</span>
                </div>
              )}
              <p className={'text-sm leading-snug text-tenue ' + (varias ? '' : 'mt-1')}>{f.cuando}</p>
            </div>
          );
        })}
      </div>
    </Panel>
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
// martes". Es la misma de las clases, así que se reconoce sin aprender nada.
//
// ES UN RENGLÓN Y NO UNA TARJETA (24/12/2026). Con la barra del cupo cada uno medía
// ciento cuarenta píxeles, y con doce grupos la lista eran tres pantallas. La barra pasó
// a ser una frase, que dice lo mismo.
//
// EL NOMBRE VA ENTERO, sin cortar. Los que se llaman parecido se distinguen por el final
// —"Influence – Nivel 1" y "Influence – Nivel 2"— y es justo lo que se comía el corte.
// ----------------------------------------------------------------------------
export function FilaGrupo({
  nombre,
  dias,
  hora,
  horario,
  detalle,
  alumnos,
  cupo,
  apagada = false,
  alTocar,
}: {
  nombre: string;
  dias: string | null;       // "mar", "mar · jue"; null si no tiene día fijo
  hora: string | null;       // la hora, o la fecha si es de un solo día; null si no hay una sola
  horario?: string | null;   // escrito entero, si la hojita no alcanza a decirlo
  detalle?: string | null;
  alumnos: number | null;    // null mientras no se sabe
  cupo?: number | null;
  apagada?: boolean;
  alTocar: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={alTocar}
        className="group flex w-full items-center gap-3.5 px-5 py-4 text-left transition-colors hover:bg-acento-suave/40 active:bg-acento-suave"
      >
        <span
          className={
            'flex h-12 w-14 shrink-0 flex-col overflow-hidden rounded-lg text-center ring-1 ring-inset '
            + (apagada ? 'bg-fondo ring-linea' : 'bg-panel shadow-apoyo ring-contorno')
          }
        >
          <span
            className={
              'whitespace-nowrap py-0.5 text-[11px] font-semibold leading-tight '
              + (apagada ? 'bg-linea/70 text-tenue' : 'bg-acento text-sobre-acento')
            }
          >
            {dias ?? 'fechas'}
          </span>
          <span
            className={
              'plata flex flex-1 items-center justify-center font-bold leading-none '
              + (hora ? 'text-base tracking-[-0.03em] ' : 'text-xs ')
              + (apagada ? 'text-tenue' : 'text-tinta')
            }
          >
            {hora ?? (dias === null ? 'sueltas' : 'varias')}
          </span>
        </span>

        <span className="min-w-0 flex-1 text-sm leading-snug">
          <span
            className={
              'block break-words text-[1.0625rem] font-semibold leading-snug tracking-[-0.01em] '
              + (apagada ? 'text-tenue' : 'text-tinta')
            }
          >
            {nombre}
          </span>
          {horario && <span className="plata mt-0.5 block font-medium text-tinta">{horario}</span>}
          {detalle && <span className="mt-0.5 block text-tenue">{detalle}</span>}
          {alumnos !== null && (
            <span className={'plata mt-0.5 block ' + (apagada ? 'text-tenue' : 'font-medium text-tinta')}>
              {cuantaGente(alumnos, cupo)}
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
    </li>
  );
}

export function cuantaGente(alumnos: number, cupo?: number | null): string {
  if (alumnos === 0) return 'sin alumnos todavía';
  if (!cupo) return alumnos === 1 ? '1 alumno' : `${alumnos} alumnos`;
  return `${alumnos} de ${cupo} ` + (alumnos >= cupo ? '· completo' : 'alumnos');
}

// ----------------------------------------------------------------------------
// TOMARLE ASISTENCIA A UNO
//
// Se usa parado en la sala, con el celular en una mano: el renglón entero es el botón. La
// cara va porque se está mirando a la gente y no a una planilla, y la deuda porque es el
// momento en que se la puede preguntar.
//
// "Justificar" es otro botón y no va adentro del renglón: un botón adentro de otro no se
// sabe cuál responde. Por eso son dos, uno al lado del otro.
// ----------------------------------------------------------------------------
export function FilaAsistencia({
  nombre,
  foto,
  debe,
  aviso,
  estado,
  noSeCobra = false,
  alTocar,
  alJustificar,
}: {
  nombre: string;
  foto?: string | null;
  debe: string | null;       // el monto escrito, o null si está al día
  aviso?: string | null;     // el monto que avisó que pagó y falta confirmar
  estado?: 'vino' | 'falto' | 'justificado';   // sin nada, todavía no se marcó
  noSeCobra?: boolean;       // paga por clase: justificada, esta no se le cobra
  alTocar: () => void;
  alJustificar: () => void;
}) {
  const noVino = estado === 'falto' || estado === 'justificado';
  return (
    <li className="flex items-center">
      <button
        type="button"
        aria-pressed={estado === 'vino'}
        aria-label={`${nombre}: ${estado === 'vino' ? 'vino' : noVino ? 'faltó' : 'sin marcar'}`}
        onClick={alTocar}
        className={
          'flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2.5 pl-5 text-left transition-colors active:bg-acento-suave '
          + (noVino ? 'pr-2' : 'pr-5')
        }
      >
        <span className={'shrink-0 transition-opacity ' + (noVino ? 'opacity-50' : '')}>
          <Avatar nombre={nombre} foto={foto} />
        </span>
        <span className="min-w-0 flex-1">
          <span className={'line-clamp-2 font-medium leading-snug ' + (noVino ? 'text-tenue' : 'text-tinta')}>
            {nombre}
          </span>
          {/* UN SOLO RENGLÓN, así todos los alumnos ocupan lo mismo. Al que está, lo que
              importa es la plata: en rojo lo que debe, en ámbar lo que avisó que pagó. Al
              que faltó no hay a quién preguntarle: el pago avisado está en Hoy y en Cobros.
              "Faltó" va acá y no al costado, que partía el nombre en dos. */}
          <span className="plata flex flex-wrap gap-x-2 text-sm leading-snug text-tenue [&>span]:whitespace-nowrap">
            {estado === 'falto' && <span>Faltó</span>}
            {estado === 'justificado' && noSeCobra && <span>no se le cobra</span>}
            {estado === 'justificado' && noSeCobra ? null
              : debe ? <span className="font-semibold text-alerta">debe {debe}</span>
              : noVino ? estado === 'justificado' && !aviso && <span>al día</span>
              : aviso ? <span className="font-semibold text-espera">{aviso} a confirmar</span>
              : <span>al día</span>}
          </span>
        </span>
        {!noVino && (
          <span
            aria-hidden="true"
            className={
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-150 '
              + (estado === 'vino' ? 'border-acento bg-acento text-sobre-acento' : 'border-tenue/35')
            }
          >
            {estado === 'vino' && (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="h-[1.125rem] w-[1.125rem]">
                <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </span>
        )}
      </button>
      {noVino && (
        <button
          type="button"
          aria-pressed={estado === 'justificado'}
          aria-label={`${estado === 'justificado' ? 'Justificado' : 'Justificar'} a ${nombre}`}
          onClick={alJustificar}
          className={
            'mr-5 min-h-10 shrink-0 rounded-full px-3.5 text-sm font-semibold text-acento ring-1 ring-inset transition active:scale-[0.97] '
            + (estado === 'justificado' ? 'bg-acento-suave ring-transparent' : 'ring-linea hover:ring-acento/40')
          }
        >
          {estado === 'justificado' ? 'Justificado' : 'Justificar'}
        </button>
      )}
    </li>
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
  aclaracion,
  comprobante,
  acciones,
}: {
  nombre: string;
  foto?: string | null;
  detalle: string;
  monto: string;
  nota?: string | null;
  aclaracion?: string | null;   // lo que dice la app, no el alumno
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
      {aclaracion && (
        <p className="mt-3 text-sm font-semibold leading-snug text-acento">{aclaracion}</p>
      )}
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-2">{acciones}</div>
    </article>
  );
}

// ----------------------------------------------------------------------------
// UNO QUE ESTÁ EN PAUSA Y PUEDE VOLVER
//
// Dice qué pasó y qué falta, con el botón de lo que falta. El texto va entero: en un
// renglón de lista se cortaba justo donde decía qué hacer.
// ----------------------------------------------------------------------------
export function TarjetaEnPausa({
  nombre,
  foto,
  children,
  accion,
}: {
  nombre: string;
  foto?: string | null;
  children: ReactNode;
  accion: ReactNode;
}) {
  return (
    <article className={claseTarjeta + ' p-4'}>
      <div className="flex items-start gap-3.5">
        <Avatar nombre={nombre} foto={foto} />
        <div className="min-w-0 flex-1">
          <p className="font-bold leading-snug tracking-[-0.01em] text-tinta">{nombre}</p>
          <p className="mt-0.5 text-[0.9375rem] leading-snug text-tenue">{children}</p>
        </div>
      </div>
      <div className="mt-3.5 grid">{accion}</div>
    </article>
  );
}

// Un enlace con forma de botón: el comprobante que hay que mirar antes de
// confirmar, el mapa, la videollamada. Subrayados en chiquito se pasaban por alto.
export const claseEnlace =
  'inline-flex min-h-9 items-center gap-1.5 rounded-full bg-acento-suave px-3.5 text-sm font-semibold '
  + 'text-acento transition hover:brightness-[0.97] active:scale-[0.98]';

export function IconoComprobante() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="h-4 w-4">
      <path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
