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
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Avatar, Hojita, Lista, Medidor, Selector } from './ui';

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
// El fondo lo lleva SÓLO MIENTRAS ESTÁ PEGADO, que es cuando le pasan cosas por atrás.
// Arriba de todo está sobre el celeste del encabezado, y ahí era una franja color crema
// cortándolo.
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
  // Una marca invisible justo donde se pega: cuando sale de la pantalla por arriba, está
  // pegado.
  const marca = useRef<HTMLSpanElement>(null);
  const [pegado, setPegado] = useState(false);
  useEffect(() => {
    if (!marca.current) return;
    const ojo = new IntersectionObserver(([e]) => setPegado(!e.isIntersecting && e.boundingClientRect.top < 0));
    ojo.observe(marca.current);
    return () => ojo.disconnect();
  }, []);

  return (
    <>
      {!enHoja && (
        <div className="relative">
          <span ref={marca} aria-hidden="true" className="absolute left-0 top-0 h-px w-px sm:-top-14" />
        </div>
      )}
      <div
        className={enHoja
          ? 'mb-5'
          : 'sticky top-0 z-20 -mx-5 mb-2 px-5 py-2 transition-colors duration-150 sm:top-14 '
            + (pegado ? 'bg-fondo/90 backdrop-blur-md' : '')}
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
    </>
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
// La barra de los alumnos contra el cupo y la de la asistencia contra la clase.
// Cada número lleva su palabra: decía "6 de 15" y no se entendía de qué. Cuando
// se completa lo dice, porque es el dato que se viene a buscar.
//
// Son `span` porque a veces va adentro de una tarjeta que se toca entera.
// ----------------------------------------------------------------------------
export function Avance({
  va,
  falta,
  listo,
  parte,
  apagado = false,
}: {
  va: string;
  falta?: string;            // lo de la derecha mientras no se completa
  listo?: string | null;     // lo que dice cuando se completó
  parte?: number | null;     // de 0 a 1; sin esto no hay barra
  apagado?: boolean;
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
            className={
              'block h-full rounded-full transition-[width] duration-300 '
              + (apagado ? 'bg-tenue/40' : 'bg-acento')
            }
            style={{ width: `${Math.min(parte * 100, 100)}%` }}
          />
        </span>
      )}
    </span>
  );
}

function Cupo({ alumnos, cupo, apagado }: { alumnos: number; cupo?: number | null; apagado?: boolean }) {
  return (
    <Avance
      va={`${alumnos} ${alumnos === 1 ? 'alumno' : 'alumnos'}`}
      falta={cupo ? `cupo máximo ${cupo}` : undefined}
      listo={cupo && alumnos >= cupo ? 'Cupo completo' : null}
      parte={cupo ? alumnos / cupo : null}
      apagado={apagado}
    />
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
// EN QUÉ MOMENTO DEL MES VIENEN MÁS
//
// La idea es la de los horarios concurridos de Google: cuatro barras, la más alta
// encendida, y arriba la conclusión escrita.
//
// SON SEMANAS DE SIETE DÍAS Y NO "PRINCIPIO, MITAD Y FIN". Del 1 al 7 entra cada
// día de la semana una sola vez, y del 8 al 14 también: se comparan las mismas
// clases. La última llega hasta fin de mes, con dos o tres días de más.
//
// SE MIDE EL PRESENTISMO Y NO CUÁNTA GENTE FUE, que subiría sola en la semana con
// más clases. Y con menos de cinco puntos de diferencia no se elige una ganadora:
// 88 contra 90 no es un patrón, es una persona que faltó.
// ----------------------------------------------------------------------------
const SEMANAS = ['1 al 7', '8 al 14', '15 al 21', '22 a fin'];
const EN_FRASE = ['del 1 al 7', 'del 8 al 14', 'del 15 al 21', 'del 22 a fin de mes'];

export function SemanasDelMes({ porcentajes }: { porcentajes: (number | null)[] }) {
  const con = porcentajes.flatMap((p, i) => (p === null ? [] : [{ p, i }]));
  const orden = [...con].sort((a, b) => b.p - a.p);
  const mas = orden[0];
  const menos = orden[orden.length - 1];
  const hayPatron = mas.p - menos.p >= 5;
  return (
    <div>
      <p className="text-lg font-bold leading-tight tracking-[-0.02em] text-tinta">
        {hayPatron ? `Vienen más ${EN_FRASE[mas.i]}` : 'Vienen parejo todo el mes'}
      </p>
      {hayPatron && (
        <p className="mt-1 text-sm leading-snug text-tenue">Donde más aflojan es {EN_FRASE[menos.i]}.</p>
      )}
      <div className="mt-5 grid grid-cols-4 gap-2">
        {porcentajes.map((p, i) => {
          const encendida = !hayPatron || p === mas.p;
          return (
            <div key={SEMANAS[i]} className="text-center">
              <div className="flex h-28 flex-col justify-end">
                <p className={'plata mb-1.5 text-sm font-semibold ' + (p !== null && encendida ? 'text-tinta' : 'text-tenue')}>
                  {p === null ? '—' : `${p}%`}
                </p>
                <div
                  className={'rounded-t-lg ' + (encendida ? 'bg-acento' : 'bg-linea')}
                  // Sobre 80 y no 100: lo de arriba es para el número.
                  style={{ height: p === null ? 2 : `${Math.max(p * 0.8, 2)}%` }}
                />
              </div>
              <p className={'mt-2 text-xs leading-tight ' + (encendida ? 'font-semibold text-tinta' : 'text-tenue')}>
                {SEMANAS[i]}
              </p>
            </div>
          );
        })}
      </div>
    </div>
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
// martes". Es la misma de la clase de hoy, así que se reconoce sin aprender nada.
//
// Y abajo cuánta gente tiene, contra el cupo.
// ----------------------------------------------------------------------------
function HojitaDeGrupo({ dias, hora, apagada }: { dias: string | null; hora: string | null; apagada?: boolean }) {
  return (
    <Hojita arriba={dias ?? 'fechas'} apagada={apagada}>
      {dias === null ? (
        <span className="text-sm">sueltas</span>
      ) : hora ? (
        <span className="text-[1.375rem] tracking-[-0.04em]">{hora}</span>
      ) : (
        <span className="text-xs font-semibold leading-tight">varios horarios</span>
      )}
    </Hojita>
  );
}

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
  hora: string | null;       // la hora, o la fecha si es de un solo día; null si no hay una sola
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
        claseTarjeta + ' group block w-full p-4 text-left transition duration-200 '
        + 'hover:-translate-y-0.5 hover:shadow-flota active:translate-y-0 active:scale-[0.99] sm:p-5'
      }
    >
      <span className="flex items-center gap-4">
        <HojitaDeGrupo dias={dias} hora={hora} apagada={apagada} />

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
          <Cupo alumnos={alumnos} cupo={cupo} apagado={apagada} />
        </span>
      )}
    </button>
  );
}

// ----------------------------------------------------------------------------
// TOMARLE ASISTENCIA A UNO
//
// Se usa parado en la sala, con el celular en una mano: los tres botones se
// reparten el ancho y tienen el alto de un pulgar. La cara va porque se está
// mirando a la gente y no a una planilla, y la deuda porque es el momento en que
// se la puede preguntar.
// ----------------------------------------------------------------------------
export function FilaAsistencia<E extends string>({
  nombre,
  foto,
  debe,
  aviso,
  opciones,
  elegida,
  alElegir,
}: {
  nombre: string;
  foto?: string | null;
  debe: string | null;       // el monto escrito, o null si está al día
  aviso?: string | null;
  opciones: { id: E; texto: string }[];
  elegida?: E;
  alElegir: (e: E) => void;
}) {
  return (
    <li className="px-5 py-4">
      <div className="flex items-center gap-3">
        <Avatar nombre={nombre} foto={foto} />
        <p className="line-clamp-2 min-w-0 flex-1 font-medium leading-snug text-tinta">{nombre}</p>
        <div className="shrink-0 text-right">
          {debe
            ? <p className="plata text-sm font-semibold text-alerta">debe {debe}</p>
            : <p className="text-sm text-tenue">al día</p>}
          {aviso && <p className="plata text-xs text-tenue">{aviso}</p>}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label={`Asistencia de ${nombre}`}>
        {opciones.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={o.id === elegida}
            onClick={() => alElegir(o.id)}
            className={
              'min-h-11 rounded-xl border px-1 text-sm font-medium transition active:scale-[0.97] '
              + (o.id === elegida
                ? 'border-acento bg-acento text-sobre-acento shadow-apoyo'
                : 'border-linea bg-panel text-tenue hover:border-acento/40 hover:text-tinta')
            }
          >
            {o.texto}
          </button>
        ))}
      </div>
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
