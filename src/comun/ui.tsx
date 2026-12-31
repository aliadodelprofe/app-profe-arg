// ============================================================================
// Piezas visuales compartidas por las pantallas del profesor.
// ============================================================================
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Isotipo, Mosaico, Tilde } from './Isotipo';
import { Logotipo } from './Logotipo';
import { agendaDelDia, hoyISO, NOMBRE_MES } from './fechas';
import type { EstadoDeClase } from './fechas';
import { guardarTema, temaGuardado } from './tema';
import type { Tema } from './tema';
import type React from 'react';

// `conBarra` deja lugar abajo para la navegación fija del celular, y
// `conAccion` para la barra de acción. Sin eso, la última fila de cualquier
// lista queda tapada por la barra y nadie se da cuenta hasta que un alumno
// reclama que "no le aparece" algo que sí está.
//
// La navegación solo existe en el celular; la barra de acción, en los dos.
// ----------------------------------------------------------------------------
// EL PIE DE MARCA
//
// Adentro de una escuela manda la escuela: arriba va su nombre y su logo, y
// Tadán no aparece. Eso sigue siendo cierto y no se toca — para el alumno la
// relación es con su profe, y poner nuestra marca por encima invertiría lo que
// pasa de verdad.
//
// Pero había un agujero. El alumno podía usar la app seis meses sin enterarse
// de cómo se llama, porque entró por un link que le mandaron y nunca vio otra
// cosa que la escuela de su profe. El día que él arranque a dar clases no va a
// poder acordarse de qué era esto.
//
// La solución no es subir la marca: es bajarla. Abajo de todo, chiquita, en
// gris, tocable. Es lo que hacen Tiendanube, Shopify y Substack, que tienen el
// mismo problema: viven arriba del negocio de otro. El que se pregunta "¿qué
// es esta app?" baja y se entera; el que no se lo pregunta nunca la ve.
// ----------------------------------------------------------------------------
export function PieDeMarca() {
  return (
    <div className="mt-20 flex items-center justify-center gap-1.5 border-t border-linea pt-6">
      <span className="text-xs text-tenue">funciona con</span>
      <a
        href="https://tadan.app"
        target="_blank"
        rel="noreferrer"
        className="text-tenue transition-colors hover:text-acento"
      >
        <Logotipo className="h-3 w-auto" />
      </a>
    </div>
  );
}

export function Marco({
  children,
  conBarra = false,
  conAccion = false,
  sinPie = false,
  apoya = false,
  portada,
}: {
  children: ReactNode;
  conBarra?: boolean;
  conAccion?: boolean;
  // Las pantallas que ya muestran la marca arriba no la repiten abajo, y las
  // de paso —"Cargando…", un error— tampoco: ahí el pie quedaría flotando en
  // una pantalla vacía.
  sinPie?: boolean;
  // Lo primero va apoyado sobre el celeste. Junto con el `apoya` de la Portada.
  apoya?: boolean;
  // La franja de arriba, a todo el ancho. Va afuera del contenedor que
  // centra el contenido, porque una franja que no llega a los bordes no es
  // una franja: es otra tarjeta.
  portada?: ReactNode;
}) {
  const abajo = conBarra && conAccion
    ? 'pb-48 sm:pb-28'
    : conAccion
      ? 'pb-28'
      : conBarra
        ? 'pb-28 sm:pb-12'
        : 'pb-12';
  return (
    <div className={'min-h-screen bg-fondo ' + abajo}>
      {portada}
      {/* `relative` para quedar arriba del encabezado, que a veces sigue por atrás. */}
      <div
        className={
          'relative mx-auto w-full max-w-2xl px-5 '
          + (apoya ? 'pt-2' : portada ? 'pt-6' : 'pt-7')
        }
      >
        {/* Con el alto del celeste como mínimo: en una pantalla con un renglón solo, el
            pie quedaba montado justo donde termina el color. */}
        <div className={apoya ? 'min-h-40' : undefined}>{children}</div>
        {!sinPie && <PieDeMarca />}
      </div>
    </div>
  );
}


// ============================================================================
// LA PORTADA
//
// El título de cada pestaña, sobre una franja propia con el mosaico de la á atrás.
//
// TERMINA RECTA. Probó el corte inclinado de la página de entrada y acá hacía
// ruido: adentro todo está alineado —tarjetas, listas, botones— y una diagonal
// arriba de todo parecía un error. La inclinación queda para donde se pasa de un
// color a otro: la entrada, la puerta y el recibidor.
//
// VA EN TODAS LAS PESTAÑAS, y no sólo en la primera. Al principio la llevaban
// Hoy y la escuela del alumno, con la idea de que las demás se abren apurado y
// un adorno ahí estorba. Pero es una franja baja, y el efecto real era otro: al
// pasar de Hoy a Grupos el encabezado desaparecía y la pantalla saltaba. Un nivel
// más adentro va la misma, con `volver` arriba del título.
//
// EL MOSAICO ES EL DE LA ENTRADA DADO VUELTA: allá letras claras sobre petróleo,
// acá letras petróleo sobre celeste. Antes había unas manchas de color difuminadas,
// que no eran de ninguna marca.
//
// ES CELESTE Y NO BLANCA (23/12/2026). En blanco el mosaico casi no se veía, y las
// pestañas de carpeta necesitan un color atrás para despegarse. Petróleo no: ese es el
// de la entrada y el recibidor, que son de Tadán. Acá adentro manda la escuela, y el
// celeste deja que su nombre y su logo se lean primero.
//
// CON `apoya` SIGUE POR ATRÁS DE LO PRIMERO, que queda apoyado encima. Es sólo para las
// pestañas de carpeta, que necesitan color atrás. Se probó en todas y se sacó: el
// contenido parecía corrido para arriba. En las demás el celeste termina y el contenido
// empieza abajo.
// ============================================================================
export function Portada({
  titulo,
  bajada,
  derecha,
  principal,
  volver,
  apoya = false,
}: {
  titulo: ReactNode;
  apoya?: boolean;
  bajada?: ReactNode;
  derecha?: ReactNode;
  // Un nivel más adentro —un grupo, una asistencia— la franja es la misma, con
  // la salida arriba del título.
  volver?: { texto: string; alTocar: () => void };
  // Lo que va a la izquierda del título: el logo de la escuela, en la app del alumno.
  principal?: ReactNode;
}) {
  return (
    <div className="relative">
      <div
        className={
          'absolute inset-x-0 top-0 overflow-hidden bg-acento-suave ' + (apoya ? '-bottom-40' : 'bottom-0')
        }
      >
        <Mosaico chico className="text-acento/[0.22]" />
      </div>

      <div className="relative">
        {volver && (
          <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-4 px-5 pt-4">
            <button
              type="button"
              onClick={volver.alTocar}
              className="group -ml-2 inline-flex min-h-9 min-w-0 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-acento transition hover:bg-panel/60"
            >
              <svg
                viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"
                className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:-translate-x-0.5"
              >
                <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="truncate">{volver.texto}</span>
            </button>
            {/* A esta altura y no al lado del título: el nombre de un grupo es
                largo, y con el botón al costado se partía en tres renglones. */}
            {derecha && <div className="shrink-0">{derecha}</div>}
          </div>
        )}
        <div
          className={
            'relative mx-auto flex w-full max-w-2xl items-center justify-between gap-4 px-5 '
            + (apoya ? 'pb-4 ' : 'pb-6 ') + (volver ? 'pt-2' : 'pt-6')
          }
        >
          <div className="flex min-w-0 items-center gap-3">
            {principal}
            <div className="min-w-0">
              {/* Con el logo a la izquierda y la foto a la derecha, el nombre de la
                  escuela al tamaño de siempre se partía en dos. */}
              <Titulo chico={principal !== undefined} adentro={volver !== undefined}>{titulo}</Titulo>
              {bajada && <p className="mt-1 truncate text-sm text-tenue">{bajada}</p>}
            </div>
          </div>
          {/* Si el nombre de la escuela es largo, se corta el nombre y no el botón. */}
          {derecha && !volver && <div className="shrink-0">{derecha}</div>}
        </div>
      </div>
    </div>
  );
}


// ============================================================================
// EL CORTE ENTRE DOS FRANJAS
//
// CADA FRANJA DE COLOR ES UN TILDE GIGANTE. El de la á de Tadán tiene los dos
// bordes largos subiendo hacia la derecha y las esquinas cruzadas: redondas la
// de arriba a la derecha y la de abajo a la izquierda, filosas las otras dos.
// Una franja que `empieza` lleva el borde de arriba del tilde y una que
// `termina` lleva el de abajo, así que entre las dos arman la forma entera.
//
// Antes había una onda. Separaba bien, pero es la misma onda de miles de
// páginas; esto sólo puede ser de acá.
//
// LOS DOS TRAZADOS SON EL MISMO, girado media vuelta: cada punto (x, y) de uno
// es (1440 - x, 150 - y) en el otro. Si se toca uno, hay que tocar los dos.
//
// Hacen falta LOS DOS colores: `desde` es el que termina y `hasta` el que
// viene. Lo que se dibuja es siempre lo de AFUERA del tilde, así que el color
// de la franja puede ir en `transparent` y dejar ver lo que ella tenga atrás:
// es lo que hacen el encabezado y el cierre de la entrada con su mosaico.
//
// El alto acompaña al ancho para que la inclinación sea la misma en un teléfono
// y en un monitor. El dibujo se pasa tres unidades de su caja para tapar la
// rayita que queda por redondeo entre el SVG y lo que tiene pegado.
// ============================================================================
export function Corte({
  forma,
  desde,
  hasta,
  alto = 'h-[10.42vw]',
}: {
  forma: 'empieza' | 'termina';
  desde: string;
  hasta: string;
  alto?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className="block leading-[0]"
      style={{ background: forma === 'empieza' ? hasta : desde }}
    >
      <svg
        viewBox="0 0 1440 150" preserveAspectRatio="none"
        className={'block w-full overflow-visible ' + alto}
      >
        {forma === 'empieza' ? (
          <path d="M0,-3 L0,140 L1200,32 C1320,21 1440,-6 1440,136 L1440,-3 Z" fill={desde} />
        ) : (
          <path d="M1440,153 L1440,10 L240,118 C120,129 0,156 0,14 L0,153 Z" fill={hasta} />
        )}
      </svg>
    </div>
  );
}

export function Aviso({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="anim-aparecer flex items-start gap-2.5 rounded-xl border border-alerta/25 bg-alerta-suave px-3.5 py-3 text-sm text-alerta"
    >
      {/* El ícono no es decoración: un bloque de texto rojo se puede confundir
          con un dato en rojo —una deuda, por ejemplo—. El triángulo dice
          "esto es un problema" antes de que empieces a leer. */}
      <svg
        viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0"
      >
        <path d="M12 9v4M12 17h.01M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"
              strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="min-w-0">{children}</span>
    </p>
  );
}

// ----------------------------------------------------------------------------
// LO QUE ESTÁ EN CAMINO
//
// Ni un error ni un logro: algo que la persona ya hizo y que todavía depende
// de otro. El alumno avisó que transfirió y su profe tiene que confirmarlo.
//
// Antes esto era una línea de 14px colgada abajo del número, del mismo color
// que los enlaces. Quedaba tapada entre la cifra grande y la lista de cargos,
// y es justo lo que la persona viene a buscar: "¿llegó lo que mandé?". Si no
// lo encuentra, vuelve a avisar el mismo pago, o le escribe al profe.
//
// Lleva ícono por el mismo motivo que el Aviso: el reloj dice "esto está en
// curso" antes de que empieces a leer, y lo distingue de un número en rojo.
//
// Y tiene COLOR PROPIO, que antes no tenía: se pintaba con el acento, o sea
// con el color de la marca y de los botones. Eso lo dejaba diciendo dos cosas
// a la vez —"esto es de Tadán" y "esto está esperando"— y lo confundía con
// algo tocable. El ámbar no es ni el verde de cobrado ni el rojo de vencido:
// es el único estado que depende de otra persona.
// ----------------------------------------------------------------------------
export function EnEspera({
  titulo,
  children,
  detalle,
}: {
  titulo: string;
  children?: ReactNode;
  // Lo que hay detrás del resumen, si hay algo que mirar. Cerrado al
  // principio: el bloque está para contestar "¿llegó lo que mandé?" de un
  // vistazo, y una lista abierta todo el tiempo convierte la respuesta de un
  // vistazo en algo para leer. Abierto solo cuando lo pedís.
  detalle?: ReactNode;
}) {
  const [abierto, setAbierto] = useState(false);

  return (
    <div className="anim-aparecer flex items-start gap-3 rounded-2xl border border-espera/25 bg-espera-suave px-4 py-3.5">
      <svg
        viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
        aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-espera"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="min-w-0 flex-1">
        <p className="text-[0.9375rem] font-semibold leading-snug text-espera">{titulo}</p>
        {children && (
          <p className="mt-0.5 text-sm leading-snug text-tenue">{children}</p>
        )}

        {detalle && (
          <>
            <button
              type="button"
              onClick={() => setAbierto((v) => !v)}
              aria-expanded={abierto}
              className="mt-2 inline-flex min-h-9 items-center gap-1 text-sm font-medium text-acento transition active:scale-[0.97]"
            >
              {abierto ? 'Ocultar el detalle' : 'Ver el detalle'}
              <svg
                viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                aria-hidden="true"
                className={
                  'h-3.5 w-3.5 shrink-0 transition-transform duration-150 '
                  + (abierto ? 'rotate-180' : '')
                }
              >
                <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            {abierto && <div className="anim-aparecer mt-1">{detalle}</div>}
          </>
        )}
      </div>
    </div>
  );
}

// El petróleo de la marca, igual en claro y en oscuro, para una franja entera.
// Se pasa como `style` y cambia el acento de todo lo que haya adentro. Ver
// Recibidor.tsx, que es donde se explica por qué.
export const enPetroleo = {
  '--color-acento': '#23627d',
  '--color-sobre-acento': '#f6f1e8',
};

// ----------------------------------------------------------------------------
// LO DESTACADO
//
// Lo que esta persona vino a ver: la clase de hoy para el profe, la próxima para
// el alumno. Una por pantalla.
//
// ES UNA ENTRADA DE AGENDA. Adelante va la hoja del calendario, que es lo que
// dice de qué se trata antes de leer nada.
//
// La primera versión era un rectángulo petróleo con las esquinas del tilde y el
// tilde de fondo, y parecía una tarjeta de crédito: en una app que habla de
// plata, eso se lee como una billetera. De ahí dos reglas. El color pleno va en
// la hoja y en el botón, no en la caja. Y la caja es blanca, como todas las demás: la
// distinguen el lugar —arriba de todo— y el tamaño.
//
// SI ES HOY, LA HOJA DICE LA HORA. La fecha ya se sabe; lo que se busca es a qué
// hora, y en un día con tres clases es lo único que las distingue.
//
// O se toca entera (`alTocar`) o trae su botón (`accion`), nunca las dos: un
// botón adentro de otro botón no se sabe cuál de los dos responde.
//
// `apagada` y `angosta` son para la agenda de abajo: la que todavía no toca, y
// la que tiene que entrar en dos tercios del ancho de un teléfono.
// ----------------------------------------------------------------------------
// La hoja del calendario. Arriba el día en petróleo y abajo el número o la hora.
// Los grupos tienen una más chica, en `FilaGrupo`: es la forma que tiene la app de decir
// "esto pasa tal día".
function Hojita({
  arriba,
  apagada = false,
  children,
}: {
  arriba: string;
  apagada?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={
        'flex w-[4.75rem] shrink-0 flex-col overflow-hidden rounded-xl text-center '
        + (apagada ? 'bg-fondo ring-1 ring-linea ring-inset' : 'bg-panel shadow-apoyo ring-1 ring-contorno')
      }
    >
      <span
        className={
          'w-full truncate px-1 py-1 text-xs font-semibold '
          + (apagada ? 'bg-linea/70 text-tenue' : 'bg-acento text-sobre-acento')
        }
      >
        {arriba}
      </span>
      <span
        className={
          'plata flex min-h-[3.25rem] flex-1 flex-col items-center justify-center px-1 py-2 font-bold leading-none '
          + (apagada ? 'text-tenue' : 'text-tinta')
        }
      >
        {children}
      </span>
    </span>
  );
}

type Tarjeta = {
  etiqueta: string;
  iso: string;
  titulo: string;
  hora?: string | null;
  detalle?: string | null;
  accion?: { texto: string; alTocar: () => void };
  alTocar?: () => void;
};

export function Destacada({
  etiqueta,
  iso,
  titulo,
  hora,
  detalle,
  accion,
  alTocar,
  apagada = false,
  angosta = false,
  abajo,
}: Tarjeta & {
  apagada?: boolean;
  angosta?: boolean;
  abajo?: ReactNode;         // en la misma tarjeta, después de una línea
}) {
  const [a, m, d] = iso.split('-').map(Number);
  const dow = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  const horaEnLaHoja = Boolean(hora) && iso === hoyISO();

  const clase =
    'flex w-full flex-col rounded-2xl p-4 text-left transition-colors duration-300 sm:p-5 '
    // El alto parejo es sólo para la fila: sola, se estiraba hasta llenar la caja.
    + (angosta ? 'h-full ' : '')
    + (apagada ? 'bg-fondo ring-1 ring-linea ring-inset' : 'bg-panel shadow-apoyo');

  // Dos acomodos con las mismas piezas. Ancha, el nombre va al lado de la hoja;
  // angosta, abajo y a todo el ancho, porque al lado no le quedaban ni diez
  // letras por renglón.
  const ancha = "[grid-template-areas:'hoja_etiqueta''hoja_titulo''hoja_detalle'] grid-rows-[1fr_auto_1fr]";
  const areas = angosta
    ? "[grid-template-areas:'hoja_etiqueta''hoja_detalle''titulo_titulo'] grid-rows-[1fr_1fr_auto]"
    : ancha;

  const cuerpo = (
    <span className="flex w-full items-center gap-3">
      <span className={'grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] gap-x-4 ' + areas}>
        <span className="flex [grid-area:hoja]">
          <Hojita arriba={horaEnLaHoja ? 'hoy' : DIA_CORTO[dow]} apagada={apagada}>
            {horaEnLaHoja ? (
              <span className="text-[1.375rem] tracking-[-0.04em]">{hora}</span>
            ) : (
              <>
                <span className="text-[2rem] tracking-[-0.04em]">{d}</span>
                <span className="mt-1 text-xs font-normal text-tenue">{NOMBRE_MES[m - 1].slice(0, 3)}</span>
              </>
            )}
          </Hojita>
        </span>
        <span
          className={
            'self-end text-sm font-semibold leading-snug [grid-area:etiqueta] '
            + (apagada ? 'text-tenue' : 'text-acento')
          }
        >
          {etiqueta}
        </span>
        <span
          className={
            'line-clamp-2 text-xl font-bold leading-tight tracking-[-0.025em] [grid-area:titulo] '
            + (angosta ? 'mt-3 ' : 'mt-0.5 ')
            + (apagada ? 'text-tenue' : 'text-tinta')
          }
        >
          {titulo}
        </span>
        <span className="mt-0.5 line-clamp-2 text-[0.9375rem] leading-snug text-tenue [grid-area:detalle]">
          {!horaEnLaHoja && hora && <span className="plata font-semibold text-tinta">{hora}</span>}
          {!horaEnLaHoja && hora && detalle && ' · '}
          {detalle}
        </span>
      </span>
      {alTocar && !angosta && (
        <svg
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
          aria-hidden="true" className="h-5 w-5 shrink-0 text-acento"
        >
          <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  );

  if (alTocar) {
    return (
      <button type="button" onClick={alTocar} className={clase + ' active:scale-[0.99]'}>
        {cuerpo}
      </button>
    );
  }
  return (
    <div className={clase}>
      {cuerpo}
      {accion && (
        <div className="mt-auto grid pt-4">
          {/* Apagada también el botón, pero anda: la asistencia de la que ya
              terminó se toma desde acá. */}
          {apagada ? (
            <button
              type="button" onClick={accion.alTocar}
              className={baseBoton + ' border border-linea text-tenue hover:border-acento/40 hover:text-acento'}
            >
              {accion.texto}
            </button>
          ) : (
            <Boton type="button" onClick={accion.alTocar}>{accion.texto}</Boton>
          )}
        </div>
      )}
      {abajo && (
        <div className="-mx-4 -mb-4 mt-4 border-t border-linea sm:-mx-5 sm:-mb-5 sm:mt-5">{abajo}</div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------
// LA AGENDA DE HOY
//
// Con una clase es la tarjeta sola, a todo el ancho. Con más, van en fila hacia
// la derecha: la que toca encendida y las otras apagadas hasta que les llegue el
// turno. Antes las otras eran una lista aparte, "También hoy", y parecían de otra
// categoría cuando son lo mismo más tarde.
//
// CADA UNA OCUPA DOS TERCIOS, así que de la siguiente se ve la mitad. Esa mitad
// es la que dice que hay que correrla: con las tarjetas al ancho justo, en el
// celular no hay ninguna pista de que haya algo más. En la computadora además
// van dos flechas, porque con un mouse común no se puede correr de costado.
//
// SE ACTUALIZA SOLA. Cuando termina una clase la siguiente pasa adelante, sin
// recargar: el profe puede tener la pantalla abierta toda la tarde.
// ----------------------------------------------------------------------------
const COMO_VA: Record<EstadoDeClase, string> = {
  ahora: 'Ahora',
  primera: 'La próxima',
  despues: 'Después',
  termino: 'Ya terminó',
};

export function AgendaDeHoy<T extends { id: string; start_time: string | null; duration_min: number | null }>({
  clases,
  tarjeta,
}: {
  clases: T[]; // las de hoy, por hora
  tarjeta: (clase: T) => Omit<Tarjeta, 'etiqueta'>;
}) {
  const [, refrescar] = useState(0);
  useEffect(() => {
    const t = setInterval(() => refrescar((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  const agenda = agendaDelDia(clases);
  const primera = agenda[0]?.clase.id;

  const pista = useRef<HTMLUListElement>(null);
  // Cuando cambia la que toca, la fila vuelve al principio, que es donde quedó.
  useEffect(() => { pista.current?.scrollTo({ left: 0 }); }, [primera]);

  function correr(lado: 1 | -1) {
    const p = pista.current;
    const una = p?.firstElementChild;
    if (p && una) p.scrollBy({ left: lado * (una.clientWidth + 12), behavior: 'smooth' });
  }

  if (agenda.length === 0) return null;
  if (agenda.length === 1) {
    const { clase, estado } = agenda[0];
    return (
      <Destacada {...tarjeta(clase)} etiqueta={estado === 'primera' ? 'Tu clase de hoy' : COMO_VA[estado]} />
    );
  }

  return (
    <section aria-label="Tus clases de hoy">
      <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
        <h2 className="text-xl font-bold tracking-[-0.02em] text-tinta">
          Hoy tenés {agenda.length} clases
        </h2>
        <span className="hidden gap-2 sm:flex">
          {([[-1, 'Clase anterior', 'M15 6l-6 6 6 6'], [1, 'Clase siguiente', 'M9 6l6 6-6 6']] as const)
            .map(([lado, texto, trazo]) => (
              <button
                key={texto} type="button" aria-label={texto} onClick={() => correr(lado)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-panel text-acento shadow-apoyo transition hover:bg-acento hover:text-sobre-acento active:scale-95"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true" className="h-4 w-4">
                  <path d={trazo} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            ))}
        </span>
      </div>
      {/* En el celular llega hasta el borde de la pantalla: la tarjeta que se
          corta contra el margen parece mal puesta; contra el borde, que sigue. */}
      <ul
        ref={pista}
        className="-mx-5 -mb-3 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-3 [scrollbar-width:none] sm:mx-0 sm:scroll-px-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {agenda.map(({ clase, estado }, i) => (
          <li
            key={clase.id}
            className="w-[calc((100vw-2rem)/1.5)] shrink-0 snap-start sm:w-[calc((100%-0.75rem)/1.5)]"
          >
            <Destacada {...tarjeta(clase)} etiqueta={COMO_VA[estado]} apagada={i > 0} angosta />
          </li>
        ))}
      </ul>
    </section>
  );
}

// ----------------------------------------------------------------------------
// EL VACÍO
//
// Antes era una frase gris suelta en el medio de la nada, que es como se ve
// una app rota. Un vacío bien hecho hace tres cosas: ocupa el lugar donde iba
// el contenido —así la pantalla no se desinfla—, dice en una línea por qué no
// hay nada, y ofrece la salida si la hay.
//
// El dibujo es la á, del mismo gris que el texto: acompaña la frase en vez de
// llamar más que ella. El tilde solo queda para lo que está cargando.
// ----------------------------------------------------------------------------
export function Vacio({
  children,
  accion,
  pasos,
}: {
  children: ReactNode;
  accion?: ReactNode;
  // Qué hacer, en orden. Una pantalla vacía que solo dice que está vacía le
  // deja al usuario el trabajo de averiguar qué sigue; con los pasos, el
  // vacío pasa de ser un problema a ser el primer renglón de una receta.
  pasos?: [string, string][];
}) {
  // Sin recuadro punteado. El recuadro decía "acá iba una caja que no está",
  // que es describir el hueco en vez de llenarlo. El aire y el dibujo alcanzan.
  return (
    <div className="anim-aparecer flex flex-col items-center gap-4 px-2 py-12 text-center">
      {/* El dibujo trae aire alrededor: se compensa para que quede cerca. */}
      <Isotipo className="-my-4 h-28 w-28 text-tenue" />
      <p className="max-w-sm text-pretty leading-relaxed text-tenue">{children}</p>

      {/* Los pasos, iguales a los de la portada: números adentro del tilde y
          unidos por una línea, porque van en orden. */}
      {pasos && pasos.length > 0 && (
        <ol className="mt-2 w-full max-w-sm rounded-2xl bg-panel px-6 pb-6 pt-7 text-left shadow-apoyo">
          {pasos.map(([titulo, bajada], i) => (
            <li key={titulo} className="relative flex gap-4 pb-6 last:pb-0">
              {i < pasos.length - 1 && (
                <span aria-hidden="true" className="absolute bottom-0 left-5 top-10 w-0.5 -translate-x-1/2 bg-acento/20" />
              )}
              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center">
                <Tilde className="absolute inset-0 h-full w-full text-acento" />
                <span className="plata relative font-bold text-sobre-acento">{i + 1}</span>
              </span>
              <span className="min-w-0 pt-1">
                <span className="block font-semibold leading-snug text-tinta">{titulo}</span>
                <span className="mt-0.5 block text-sm leading-snug text-tenue">{bajada}</span>
              </span>
            </li>
          ))}
        </ol>
      )}

      {accion}
    </div>
  );
}

// ----------------------------------------------------------------------------
// MIENTRAS CARGA
//
// "Cargando…" usaba el mismo componente que "acá no hay nada", con el mismo
// ícono quieto. Son lo contrario: uno dice que esperes y el otro que no hay
// qué esperar. Acá el tilde se llena, una y otra vez.
//
// Es para cuando todavía no se sabe qué pantalla viene. Si ya se sabe que viene
// una lista, va el Esqueleto.
// ----------------------------------------------------------------------------
export function Cargando({ children = 'Cargando…' }: { children?: ReactNode }) {
  return (
    <div role="status" className="flex flex-col items-center gap-4 px-6 py-16 text-center">
      <span className="relative block h-14">
        <Tilde className="h-14 w-auto text-acento/20" />
        <Tilde className="anim-llenar absolute inset-0 h-14 w-auto text-acento" />
      </span>
      <p className="text-tenue">{children}</p>
    </div>
  );
}


// ============================================================================
// LO QUE SE ABRE SI LO PEDÍS
//
// Una pantalla no puede mostrar tres listas largas una abajo de la otra. No es
// que sea fea: es que obliga a scrollear por encima de cosas que no se estaban
// buscando para llegar a la que sí. Y cuanto más usa la app el alumno, más
// larga se hace la de "lo que pagaste" — la pantalla empeora con el uso, que
// es lo peor que le puede pasar a una.
//
// Así que lo urgente queda a la vista y el resto se abre si lo pedís. El
// encabezado cerrado tiene que decir lo suficiente para no tener que abrirlo:
// cuántos son y cuánto suman. Un "Ver más" que no dice qué hay adentro obliga
// a abrir para averiguar si hacía falta abrir.
// ============================================================================
export function Desplegable({
  titulo,
  resumen,
  abiertoAlPrincipio = false,
  children,
}: {
  titulo: string;
  resumen?: ReactNode;
  abiertoAlPrincipio?: boolean;
  children: ReactNode;
}) {
  const [abierto, setAbierto] = useState(abiertoAlPrincipio);
  return (
    <div className="mt-3 overflow-hidden rounded-2xl bg-panel shadow-apoyo">
      <button
        type="button"
        onClick={() => setAbierto((x) => !x)}
        aria-expanded={abierto}
        className="flex w-full items-center justify-between gap-4 p-5 text-left transition-colors hover:bg-acento-suave/40 active:bg-acento-suave"
      >
        <span className="min-w-0">
          <span className="block text-lg font-bold leading-tight tracking-[-0.02em] text-tinta">{titulo}</span>
          {resumen && (
            <span className="plata mt-1 block text-sm leading-snug text-tenue">{resumen}</span>
          )}
        </span>
        <svg
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
          aria-hidden="true"
          className={
            'h-5 w-5 shrink-0 text-acento transition-transform duration-200 '
            + (abierto ? 'rotate-180' : '')
          }
        >
          <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {/* La lista de adentro no trae su propia caja: ya está en esta. */}
      {abierto && (
        <div className="anim-aparecer border-t border-linea [&_ul]:rounded-none [&_ul]:shadow-none">
          {children}
        </div>
      )}
    </div>
  );
}


// ============================================================================
// LA CELEBRACIÓN
//
// Para el único momento bueno de una pantalla de plata: no te debe nadie, o no
// debés nada.
//
// Al principio eso se veía igual que lo malo: un número grande sobre el mismo
// papel, con el color apenas distinto. La app trataba la buena noticia con la
// misma cara con la que te dice que te deben cuatrocientos mil pesos.
//
// Es celeste, el mismo de lo destacado. Fue petróleo lleno y era demasiado: la
// persona no tiene nada que hacer acá, y ese color es el de los botones.
// ============================================================================
export function Celebracion({
  titulo,
  children,
}: {
  titulo: string;
  children?: ReactNode;
}) {
  return (
    <div className="anim-entrar rounded-2xl bg-panel px-6 py-8 text-center shadow-apoyo">
      <p className="text-2xl font-bold leading-tight tracking-[-0.02em] text-acento">{titulo}</p>
      {children && (
        <p className="mx-auto mt-2 max-w-xs text-[0.9375rem] leading-snug text-tenue">{children}</p>
      )}
    </div>
  );
}

// La Tarjeta se fue.
//
// Era el rectángulo con borde, fondo y sombra en el que metíamos cada cosa.
// Diez de esos uno abajo del otro convertían la pantalla en una grilla de
// jaulas donde nada pesaba más que nada, y era la razón principal por la que
// la app se veía como un sistema y no como una app.
//
// Lo que separa ahora es el aire, el tamaño de la letra y una línea de un
// píxel. Lo que lleva sombra es lo que flota de verdad: una hoja, la barra
// de acción, la navegación.
//
// Volvió en parte en diciembre, y con una regla: ver comun/Tarjetas.tsx.


// ---------------------------------------------------------------------------
// Carga de datos: pide, y devuelve una de tres cosas — todavía nada, un error,
// o los datos. Las pantallas se limitan a mostrar cuál de las tres es.
//
// Y vuelve a preguntar cuando la pestaña recupera el foco. Esto no es un lujo:
// el alumno avisa que transfirió desde su celular, el profe confirma desde el
// suyo, y si la pantalla del alumno no se entera queda mostrando una deuda que
// ya no existe. Nadie recarga una app a mano para ver si cambió algo.
// ---------------------------------------------------------------------------
export function useCarga<T>(pedir: () => Promise<T>, claves: unknown[]) {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Se incrementa para pedir los datos de nuevo, después de crear algo.
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    let vivo = true;
    setDatos(null);
    setError(null);
    pedir()
      .then((d) => { if (vivo) setDatos(d); })
      .catch((e: Error) => { if (vivo) setError(e.message); });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...claves, vuelta]);

  // Al volver a la pestaña, preguntar de nuevo. Con un mínimo de tres segundos
  // entre una y otra, para que alternar rápido entre ventanas no se convierta
  // en una ráfaga de consultas.
  const ultima = useRef(0);
  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState !== 'visible') return;
      const ahora = Date.now();
      if (ahora - ultima.current < 3000) return;
      ultima.current = ahora;
      setVuelta((v) => v + 1);
    };
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('focus', alVolver);
    // Y cuando vuelve internet: el error dice "volvé a intentarlo" y no hay botón.
    window.addEventListener('online', alVolver);
    return () => {
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('focus', alVolver);
      window.removeEventListener('online', alVolver);
    };
  }, []);

  return { datos, error, recargar: () => setVuelta((v) => v + 1) };
}

// ---------------------------------------------------------------------------
// Piezas de formulario
// ---------------------------------------------------------------------------
// Alto de 44px, anillo de foco teñido en vez del borde que cambia de color, y
// el `placeholder` más apagado que el texto: sin esa diferencia, un campo con
// pista escrita se lee como un campo ya completado.
// `min-w-0` por el mismo motivo que en Campo: un input tiene un ancho mínimo
// propio —el navegador se lo da por el tipo, y en los de fecha y hora es
// grande— y adentro de un flex eso gana sobre el `w-full`. Con las dos clases,
// un campo nunca es más ancho que el lugar que tiene.
const claseInput =
  'w-full min-w-0 rounded-xl bg-campo border border-linea px-3.5 py-2.5 text-tinta ' +
  'placeholder:text-tenue/50 outline-none transition ' +
  'focus:border-acento focus:ring-4 focus:ring-acento/15 ' +
  'disabled:opacity-50';

export function Campo({
  etiqueta,
  ayuda,
  children,
}: {
  etiqueta: string;
  ayuda?: string;
  children: ReactNode;
}) {
  // `min-w-0` NO es decoración.
  //
  // Un campo adentro de una grilla o de un flex arranca con `min-width: auto`,
  // que quiere decir "nunca más angosto que mi contenido". Y un <input
  // type="time"> trae un ancho mínimo propio del navegador, bastante grande en
  // Safari. Entre las dos cosas, la columna se estiraba más que su lugar y el
  // campo de la hora se salía de la tarjeta: el `w-full` del input no alcanza,
  // porque el que crecía era el contenedor.
  //
  // Va acá y no en cada pantalla: es la clase de arreglo que, puesto en un
  // lugar, no vuelve a pasar en ninguno.
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm font-medium text-tinta">{etiqueta}</span>
      {children}
      {ayuda && <span className="text-xs leading-relaxed text-tenue">{ayuda}</span>}
    </label>
  );
}

export function Texto(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={claseInput} />;
}

export function Area(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={claseInput + ' min-h-24 resize-y'} />;
}

// El desplegable, con la misma pinta que los demás campos.
//
// Estaba escrito a mano cinco veces, con la lista de clases copiada y pegada
// en cinco archivos. Eso no es un detalle de prolijidad: el día que cambie el
// color del foco o el radio de los campos, cuatro de esos cinco van a quedar
// como estaban y nadie se va a dar cuenta hasta que alguien mire dos pantallas
// juntas.
export function Selector({
  className = '',
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={claseInput + ' ' + className}>
      {children}
    </select>
  );
}

// LA ACCIÓN DE SEGUNDA.
//
// Se lee, se toca, y no le disputa la atención a la de al lado. Mismo alto
// táctil que una pastilla (min-h-9) pero sin fondo: el peso lo da el color.
//
// Existe porque había dos lugares —la foto del alumno y el logo de la
// escuela— donde "cambiar" y "sacar" se dibujaban con el MISMO botón, y no
// son lo mismo: cambiar la foto lo hace todo el mundo, sacarla uno de cada
// veinte. Dos acciones del mismo peso visual obligan a leer las dos para
// saber cuál es la que buscabas.
export const claseAccionTenue =
  'inline-flex min-h-9 items-center justify-center rounded-full px-3 py-1.5 text-sm ' +
  'font-medium text-tenue transition hover:text-tinta active:scale-[0.97] ' +
  'disabled:pointer-events-none disabled:opacity-45';

// El aspecto de una opción que se elige tocándola. Vive afuera de `Opciones`
// porque hay dos lugares que necesitan la misma pinta con otro comportamiento:
// elegir UNA de varias (esto) y marcar VARIAS de una lista (las actividades de
// la escuela, las del grupo). Si cada uno se dibujara por su cuenta, el mismo
// formulario terminaría con dos clases de botón que hacen lo mismo y no se
// parecen — que es exactamente lo que había.
export function claseOpcion(activa: boolean): string {
  return (
    'min-h-10 rounded-xl border px-3.5 py-2 text-sm font-medium transition '
    + 'active:scale-[0.97] '
    + (activa
      ? 'border-acento bg-acento text-sobre-acento shadow-apoyo'
      : 'border-linea bg-panel text-tenue hover:border-acento/40 hover:text-tinta')
  );
}

export function Opciones<T extends string>({
  valor,
  opciones,
  alElegir,
}: {
  valor: T;
  opciones: { valor: T; texto: string }[];
  alElegir: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          onClick={() => alElegir(o.valor)}
          className={claseOpcion(valor === o.valor)}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

// ----------------------------------------------------------------------------
// LOS DOS BOTONES
//
// La diferencia entre los dos tiene que ser de JERARQUÍA, no de "uno es un
// botón y el otro casi". El secundario de antes era un rectángulo con borde
// gris y texto gris: a un metro de distancia se lee idéntico a un control
// deshabilitado, y eso hace que la gente no lo toque.
//
// Ahora el secundario está TEÑIDO con el color de acción. Sigue siendo
// claramente menos importante que el primario —no tiene fondo lleno— pero se
// lee como algo que se puede tocar, que es todo lo que tenía que decir.
//
// Los dos tienen alto mínimo de 44px. No es un número estético: es el tamaño
// por debajo del cual un dedo empieza a errarle, y es la diferencia entre una
// app que se usa parado en una sala y una que hay que usar sentado.
// ----------------------------------------------------------------------------
const baseBoton =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 ' +
  'font-medium transition-[transform,background-color,box-shadow,border-color] duration-150 ' +
  'active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45';

export function Boton({
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={
        baseBoton +
        ' bg-acento text-sobre-acento shadow-apoyo' +
        ' hover:brightness-[1.07] hover:shadow-flota'
      }
    >
      {children}
    </button>
  );
}

export function BotonSecundario({
  children,
  className = '',
  ...props
}: React.ComponentPropsWithRef<'button'>) {
  return (
    <button
      {...props}
      className={
        baseBoton +
        ' bg-acento-suave text-acento text-sm' +
        ' hover:brightness-[0.97] ' +
        className
      }
    >
      {children}
    </button>
  );
}

// ----------------------------------------------------------------------------
// Confirmación antes de una acción que el alumno no puede deshacer solo.
//
// No es un "¿estás seguro?" decorativo: el texto tiene que decir exactamente
// qué va a pasar y desde cuándo. Un cartel que no informa nada solo entrena a
// la gente a apretar "Sí" sin leer.
//
// El foco arranca en Cancelar a propósito. Si alguien abrió esto sin querer,
// la tecla Enter tiene que sacarlo, no confirmarle el cambio.
// ----------------------------------------------------------------------------
export function Confirmacion({
  titulo,
  children,
  confirmar,
  haciendo = 'Cambiando…',
  trabajando = false,
  alConfirmar,
  alCancelar,
}: {
  titulo: string;
  children: ReactNode;
  confirmar: string;
  haciendo?: string;         // lo que dice mientras trabaja
  trabajando?: boolean;
  alConfirmar: () => void;
  alCancelar: () => void;
}) {
  const cancelarRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelarRef.current?.focus();
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape' && !trabajando) alCancelar();
    }
    document.addEventListener('keydown', tecla);
    // Mientras el cartel está abierto, la página de atrás no se mueve.
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', tecla);
      document.body.style.overflow = antes;
    };
  }, [alCancelar, trabajando]);

  return (
    <div
      className="anim-aparecer fixed inset-0 z-50 flex items-center justify-center bg-velo p-5 backdrop-blur-md"
      onClick={() => { if (!trabajando) alCancelar(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        // Sin esto, un clic adentro del cartel llega al fondo y lo cierra.
        onClick={(e) => e.stopPropagation()}
        className="anim-entrar w-full max-w-sm rounded-3xl border border-contorno bg-panel p-5 shadow-tapa"
      >
        <p className="mb-2 text-lg font-bold tracking-tight text-tinta">{titulo}</p>
        <div className="mb-5 text-sm leading-relaxed text-tenue">{children}</div>
        <div className="flex gap-2">
          <Boton type="button" onClick={alConfirmar} disabled={trabajando}>
            {trabajando ? haciendo : confirmar}
          </Boton>
          <BotonSecundario ref={cancelarRef} type="button" onClick={alCancelar} disabled={trabajando}>
            Cancelar
          </BotonSecundario>
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------
// La marca.
//
// EL NOMBRE YA NO ES PROVISORIO. Tadán quedó presentado en el INPI en
// noviembre de 2026, en las clases 9, 42 y 41, así que dejó de tener sentido
// mantener la palabra suelta en texto para poder cambiarla barata.
//
// Son dos piezas dibujadas por Astrid, cada una en su archivo: el isotipo —la
// á, que es un pedazo literal del logotipo— y el logotipo completo. Las dos
// toman el color de quien las usa, así que son siempre el token de la app y
// no una copia del azul que puede quedar desincronizada.
//
// `marca.ts` sigue existiendo y sigue mandando en el nombre ESCRITO: el
// <title>, los textos, los avisos. Lo que ya no sale de ahí es el nombre
// DIBUJADO, que ahora vive en el arte.
//
// DÓNDE VA Y DÓNDE NO.
//
// Decía acá que alcanzaba con mostrarla en la entrada, porque "la marca ya
// cumplió su función cuando la persona entró". Eso es verdad para el profesor,
// que eligió la herramienta. Es falso para el alumno: él no eligió nada, le
// llegó un link de su profe. Para él la marca nunca cumplió ninguna función
// porque nunca la vio, y el día que empiece a dar clases no va a poder
// acordarse de cómo se llamaba esto.
//
// La regla es por contexto, no por pantalla:
//
//   · Donde NO hay una escuela de por medio —la portada, la entrada, "Mis
//     escuelas", "Mis espacios"— manda Tadán. Nadie más es dueño de esas
//     pantallas, y las dos del medio estaban anónimas.
//
//   · ADENTRO de una escuela manda la escuela. Ahí arriba va su nombre y su
//     logo, y Tadán se calla: para el alumno la relación es con su profe, y
//     poner nuestra marca por encima invierte lo que es cierto.
//
// (En escritorio la barra superior ya la lleva, pero esa barra es `sm:block` y
// se esconde en el teléfono, que es donde se usa la app. Que no apareciera en
// mobile no fue una decisión: fue un efecto de la barra responsiva.)
//
// El cuadrado con la inicial es provisorio y sale de `marca.ts`: cuando haya
// isotipo, se cambia ACÁ ADENTRO y aparece en los cuatro lugares a la vez.
// Por eso la portada también usa este componente en vez de dibujar el suyo:
// tenía una copia con otro tamaño y otro radio, y dos copias de una marca son
// dos marcas que se van separando.
// ----------------------------------------------------------------------------
export function Marca({
  tam = 'normal',
  margen = 'normal',
  negativa = false,
}: {
  tam?: 'chico' | 'normal' | 'grande';  // chico: la barra; grande: la portada
  margen?: 'normal' | 'ajustado' | 'ninguno';
  // Sobre el petróleo: papel en vez de petróleo. Es la versión "negativo sobre
  // el color de marca" de la propuesta de Astrid.
  negativa?: boolean;
} = {}) {
  const abajo = margen === 'ninguno' ? '' : margen === 'ajustado' ? 'mb-5 ' : 'mb-8 ';
  const cuadrado =
    tam === 'grande' ? 'h-10 w-10 rounded-2xl text-lg'
    : tam === 'chico' ? 'h-7 w-7 rounded-lg text-sm'
    : 'h-9 w-9 rounded-xl text-lg';
  return (
    <div className={abajo + 'flex items-center ' + (tam === 'chico' ? 'gap-2' : 'gap-2.5')}>
      {/* El isotipo adentro de su mosaico. El cuadrado y el radio los dibuja
          el CSS y no el SVG: así el mismo archivo sirve para la barra, para la
          portada y para el ícono del teléfono —que va sin esquinas, porque se
          las pone el sistema operativo— sin tener tres dibujos distintos. */}
      <span className={cuadrado + ' flex items-center justify-center '
        + (negativa ? 'bg-sobre-acento text-acento' : 'bg-acento text-sobre-acento')
        + (tam === 'chico' ? '' : ' shadow-apoyo')}>
        <Isotipo className={tam === 'chico' ? 'h-7 w-7' : tam === 'grande' ? 'h-10 w-10' : 'h-9 w-9'} />
      </span>
      {/* El nombre dibujado, no escrito. El alto sale del cuadrado: la mitad
          en la barra y un poco más en las pantallas grandes, que es donde la
          marca puede ocupar lugar sin pelearle a nada.

          Va por alto y no por ancho porque el ancho lo decide el dibujo, y
          atarlo sería deformar la letra en el primer nombre más largo. */}
      <Logotipo className={'w-auto ' + (negativa ? 'text-sobre-acento ' : 'text-acento ')
        + (tam === 'chico' ? 'h-3.5' : tam === 'grande' ? 'h-[22px]' : 'h-[19px]')} />
    </div>
  );
}


// ============================================================================
// JERARQUÍA
//
// El problema que resuelven estas piezas no es estético: antes casi todo el
// texto de la app era `text-sm` y los títulos de sección eran mayúsculas
// chiquitas en gris. Con todo del mismo peso, el ojo no tiene por dónde
// entrar y hay que leer la pantalla entera para encontrar un dato.
//
// Son cuatro niveles y alcanzan. Más niveles es volver al mismo problema por
// el otro lado.
// ============================================================================

// Nivel 1 — de qué se trata esta pantalla. Uno por pantalla.
// Nivel 1 — el nombre de la pantalla.
//
// Más grande y más apretado que antes. `text-2xl` con tracking normal es el
// tamaño de un encabezado de página web; una app usa un título que ocupa el
// ancho con confianza y letras juntas. El `text-balance` evita que un nombre
// largo deje una palabra sola colgando en la segunda línea.
export function Titulo({
  children,
  chico = false,
  adentro = false,
}: {
  children: ReactNode;
  chico?: boolean;
  adentro?: boolean;         // la pantalla se abrió desde otra: pesa menos que la madre
}) {
  return (
    <h1
      className={
        'text-pretty font-bold leading-[1.1] tracking-[-0.03em] text-tinta '
        + (adentro ? 'text-2xl' : chico ? 'text-2xl sm:text-[1.75rem]' : 'text-[2rem] sm:text-[1.75rem]')
      }
    >
      {children}
    </h1>
  );
}

// Nivel 2 — los bloques adentro de una pantalla: es `Rotulo`, en Tarjetas.tsx.

// Nivel 3 — EL número. Cuánto te deben, cuánto entró, cuánto debés.
//
// Es la razón por la que alguien abre la pantalla, así que se ve antes de
// leer nada. `tabular-nums` alinea los dígitos para que dos cifras una debajo
// de la otra se puedan comparar de un vistazo.
export function Dato({
  valor,
  al,
  tono = 'normal',
  alTocar,
  children,
}: {
  valor: string;
  al: string;
  tono?: 'normal' | 'alerta' | 'espera' | 'ok';
  // Sin caja, un bloque que se toca no tiene nada que lo diga: no hay borde
  // que se ilumine ni sombra que crezca. Lo dice la flechita al final de la
  // bajada, que es lo mismo que hace cualquier fila de lista.
  alTocar?: () => void;
  children?: ReactNode;
}) {
  // El color va en el NÚMERO, no en una superficie teñida detrás.
  //
  // Antes el bloque entero se pintaba de rojo claro o verde claro. Con dos de
  // estos en la misma pantalla —lo que te deben y lo que falta confirmar— la
  // pantalla quedaba a franjas de colores, y el ojo iba al color del fondo en
  // vez de ir a la cifra. A 2,75rem y en negrita, la cifra no necesita que
  // nadie la ayude: es lo primero que se ve de la pantalla.
  const texto = {
    normal: 'text-tinta',
    alerta: 'text-alerta',
    espera: 'text-espera',
    ok:     'text-ok',
  }[tono];
  const cuerpo = (
    <>
      <p className={`plata text-[2.75rem] font-bold leading-none tracking-[-0.035em] ${texto}`}>
        {valor}
      </p>
      <p className="mt-2 flex items-center gap-1 text-[0.9375rem] leading-snug text-tenue">
        <span className="min-w-0">{al}</span>
        {alTocar && (
          <svg
            viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
            aria-hidden="true"
            className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-acento"
          >
            <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </p>
      {children}
    </>
  );

  if (alTocar) {
    return (
      <button
        onClick={alTocar}
        className="anim-aparecer group -mx-2 block w-full rounded-2xl px-2 py-2 text-left transition active:scale-[0.99] active:bg-acento-suave"
      >
        {cuerpo}
      </button>
    );
  }
  return <div className="anim-aparecer py-2">{cuerpo}</div>;
}

// Nivel 4 — la marquita al costado de algo: un formato, un estado.
export function Etiqueta({
  children,
  tono = 'normal',
}: {
  children: ReactNode;
  tono?: 'normal' | 'acento' | 'alerta' | 'espera' | 'ok';
}) {
  // Rellenas y sin borde. Una etiqueta de borde fino compite visualmente con
  // los campos y los botones, que también son rectángulos con borde; una
  // pastilla llena se lee de inmediato como "estado", no como "control".
  //
  // LOS ESTADOS LLEVAN ÍCONO, Y NO ES DECORACIÓN. Un tilde, un reloj y un
  // signo de admiración dicen lo mismo que el verde, el ámbar y el rojo para
  // quien no distingue esos colores —uno de cada doce varones—, y también
  // para cualquiera mirando la pantalla al sol. El color solo nunca alcanza
  // para cargar un significado. Los tonos que no son estado (`normal` y
  // `acento`) no llevan ninguno: ahí la pastilla es una categoría, no una
  // situación.
  const estilo = {
    normal: 'bg-linea/60 text-tenue',
    acento: 'bg-acento-suave text-acento',
    alerta: 'bg-alerta-suave text-alerta',
    espera: 'bg-espera-suave text-espera',
    ok: 'bg-ok-suave text-ok',
  }[tono];

  const icono = {
    ok:     'M20 6 9 17l-5-5',
    espera: 'M12 7v5l3 2',
    alerta: 'M12 8v4M12 16h.01',
  }[tono as 'ok' | 'espera' | 'alerta'];
  const conCirculo = tono === 'espera' || tono === 'alerta';

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium leading-none ${estilo}`}
    >
      {icono && (
        <svg
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
          aria-hidden="true" className="h-3 w-3 shrink-0"
        >
          {conCirculo && <circle cx="12" cy="12" r="9" strokeWidth="2" />}
          <path d={icono} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
      {children}
    </span>
  );
}


// ----------------------------------------------------------------------------
// EL INDICADOR — un número chico con su leyenda
//
// No es el `Dato`. El Dato es LA cifra de una pantalla, la razón por la que
// alguien la abrió, y hay uno solo. Esto es lo otro: cuatro o cinco números
// que se leen de corrido y que valen por comparación entre ellos, no por sí
// mismos. "Dio 14 clases" no dice nada; "dio 14 clases, tiene 22 alumnos y se
// le fueron 3" dice bastante.
//
// Por eso van en caja y en grilla, y por eso son chicos: si cada uno fuera
// grande competirían entre sí y la pantalla no tendría dónde empezar.
// ----------------------------------------------------------------------------
export function Indicador({
  valor,
  al,
  tono = 'normal',
}: {
  valor: ReactNode;
  al: string;
  tono?: 'normal' | 'ok' | 'espera' | 'alerta';
}) {
  const color = {
    normal: 'text-tinta',
    ok: 'text-ok',
    espera: 'text-espera',
    alerta: 'text-alerta',
  }[tono];
  return (
    <div className="rounded-2xl bg-panel px-4 py-3.5 shadow-apoyo">
      <p className={`plata text-2xl font-bold leading-none tracking-[-0.02em] ${color}`}>
        {valor}
      </p>
      <p className="mt-1.5 text-balance text-xs leading-snug text-tenue">{al}</p>
    </div>
  );
}

// ----------------------------------------------------------------------------
// EL MEDIDOR — una proporción contra su techo
//
// Un porcentaje escrito es un número que hay que interpretar; una barra se
// entiende antes de leerla. Sirve para lo que tiene un máximo conocido: el
// presentismo de un grupo contra sus clases, lo cobrado contra lo que venció.
//
// LA BARRA VA EN EL COLOR DE LA MARCA Y NO EN LOS DE ESTADO, aunque la
// tentación sea pintar de rojo un presentismo bajo. El rojo, el ámbar y el
// verde ya significan tres cosas precisas en esta app —vencido, esperando,
// cobrado— y gastarlos acá los volvería decorativos justo donde más falta
// hacen. Un 40% no es una alarma: es un dato que el profesor interpreta
// sabiendo cosas que la app no sabe.
//
// El número va al lado del nombre y no adentro de la barra: adentro se pierde
// cuando la barra es corta, que es exactamente cuando más importa leerlo.
// ----------------------------------------------------------------------------
export function Medidor({
  titulo,
  derecha,
  porcentaje,
}: {
  titulo: ReactNode;
  derecha: ReactNode;
  // De 0 a 100. Null es "no hay datos todavía", que no es lo mismo que cero:
  // un grupo donde nadie marcó asistencia no tuvo 0% de presentismo.
  porcentaje: number | null;
}) {
  const ancho = porcentaje === null ? 0 : Math.max(0, Math.min(100, porcentaje));
  return (
    <div className="py-2.5">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-sm font-medium text-tinta">{titulo}</span>
        <span className="plata shrink-0 text-sm font-medium text-tenue">{derecha}</span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-linea"
        role="progressbar"
        aria-valuenow={porcentaje ?? undefined}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        {porcentaje !== null && (
          // El mínimo de 3% es para que un valor chico pero real se vea. Sin
          // eso, un 1% se dibuja como una barra vacía y se lee como un cero.
          <div
            className="h-full rounded-full bg-acento transition-[width] duration-500"
            style={{ width: `${ancho === 0 ? 0 : Math.max(ancho, 3)}%` }}
          />
        )}
      </div>
    </div>
  );
}


// ----------------------------------------------------------------------------
// LAS BARRITAS — una serie corta en el tiempo
//
// Lo mismo lo necesitaban el resumen del profe (cuánto entró cada mes) y el
// progreso del alumno (cuántas clases tomó cada mes), y estaban dibujadas dos
// veces. Es el mismo gráfico: una sola serie, un solo color y lo que se lee
// es la FORMA —si viene parejo, si aflojó, si volvió—, no el valor de cada
// barra. Por eso no lleva leyenda, ni grilla, ni un número arriba de cada una.
//
// LOS PERÍODOS VACÍOS DE LAS PUNTAS NO SE DIBUJAN. Una escuela que arrancó en
// noviembre mostraba cuatro barras al ras del piso antes de la primera de
// verdad, y eso no se lee como "no hubo nada": se lee como que el gráfico está
// roto.
//
// LOS DEL MEDIO SÍ. Un mes sin nada entre dos meses con algo es un dato, y
// posiblemente el más importante del gráfico. Si se escondiera, un historial
// irregular se dibujaría parejo y el gráfico estaría mintiendo sobre el ritmo,
// que es justo lo único que vino a mostrar.
//
// CON MENOS DE DOS PERÍODOS NO SE DIBUJA NADA. Un gráfico de barras existe
// para comparar, y una barra sola no se compara contra nada: ocupa el ancho
// entero, llega siempre al tope porque es su propio máximo, y lo único que
// termina diciendo es el número que ya está escrito arriba en grande. No es un
// gráfico vacío, es un rectángulo. El alumno al que le tomaron asistencia un
// solo mes tiene que ver su número y nada más; el gráfico aparece cuando hay
// un segundo mes y recién entonces tiene algo que contar.
// ----------------------------------------------------------------------------
export function Barritas({
  datos,
  elegida,
  alElegir,
}: {
  datos: { clave: string; valor: number; etiqueta: string; titulo: string }[];
  // Sin esto, todas encendidas: no hay una elegida, están todas.
  elegida?: string;
  alElegir?: (clave: string) => void;
}) {
  // Se recortan las puntas vacías, nunca la elegida: si no, al pararse en un
  // mes sin movimiento desaparecería justo la barra que dice dónde estás.
  const sirve = (i: number) => datos[i].valor > 0 || datos[i].clave === elegida;
  let desde = 0;
  let hasta = datos.length - 1;
  while (desde <= hasta && !sirve(desde)) desde++;
  while (hasta >= desde && !sirve(hasta)) hasta--;
  const visibles = datos.slice(desde, hasta + 1);

  if (visibles.length < 2 || visibles.every((d) => d.valor === 0)) return null;

  const techo = Math.max(...visibles.map((d) => d.valor), 1);

  return (
    <div className="mt-5 flex h-24 items-end gap-1.5">
      {visibles.map((d) => {
        const encendida = elegida === undefined || d.clave === elegida;
        const barra = (
          <>
            {/* La barra se mide contra su propia caja y no contra la columna
                entera. Antes el porcentaje era del alto total, que incluye el
                número del mes de abajo: todo lo que pasaba del 83% del máximo
                no entraba, el navegador lo achicaba hasta el mismo tope, y un
                mes de 163.000 se dibujaba igual de alto que uno de 186.000. */}
            <span className="flex min-h-0 w-full flex-1 items-end">
              <span
                className={'block w-full rounded-t-[4px] transition-colors '
                  + (encendida
                    ? 'bg-acento'
                    : 'bg-linea group-hover:bg-acento/40')}
                style={{ height: `${Math.max((d.valor / techo) * 100, d.valor > 0 ? 4 : 2)}%` }}
              />
            </span>
            <span
              className={'text-[0.625rem] leading-none '
                + (d.clave === elegida ? 'font-semibold text-tinta' : 'text-tenue')}
            >
              {d.etiqueta}
            </span>
          </>
        );
        const clases = 'group flex h-full flex-1 flex-col justify-end gap-1.5 text-center';
        return alElegir ? (
          <button key={d.clave} onClick={() => alElegir(d.clave)} className={clases} title={d.titulo}>
            {barra}
          </button>
        ) : (
          <div key={d.clave} className={clases} title={d.titulo}>{barra}</div>
        );
      })}
    </div>
  );
}


// ============================================================================
// NAVEGACIÓN
//
// Antes las secciones colgaban una de otra: "quién me debe" y "pagos" vivían
// adentro de "grupos", así que para ir de una a la otra había que volver
// atrás primero. Son hermanas, no hijas, y ahora se ven las tres siempre.
//
// Abajo en el celular —donde llega el pulgar— y arriba en la computadora,
// que es donde el ojo busca una navegación. Es la misma lista renderizada dos
// veces con `sm:`, y no dos componentes: un menú que se puede desincronizar
// consigo mismo es un menú que en algún momento va a mentir.
// ============================================================================
export type Pestana<T extends string> = {
  id: T;
  texto: string;
  icono: ReactNode;
};

export function Navegacion<T extends string>({
  pestanas,
  activa,
  alElegir,
}: {
  pestanas: Pestana<T>[];
  activa: T;
  alElegir: (id: T) => void;
}) {
  // LA PASTILLA SE FUE.
  //
  // El ícono activo vivía adentro de una cápsula rellena. Era un recurso
  // prestado de otro sistema de diseño y, en una barra de tres ítems, la
  // cápsula era lo primero que se veía de la pantalla entera: un bloque de
  // color abajo de todo compitiendo con el contenido. Es la misma cosa que
  // sacamos de las tarjetas, en chiquito.
  //
  // Lo que marca dónde estás parado ahora es el color y el peso: el activo en
  // el color de la marca y en semibold, los otros en gris. Las apps que
  // miramos de referencia no hacen nada más que eso, y se entiende igual —
  // porque además de los tres colores está la pantalla que estás mirando.
  const boton = (p: Pestana<T>, vertical: boolean) => {
    const activo = p.id === activa;
    if (vertical) {
      return (
        <button
          key={p.id}
          onClick={() => alElegir(p.id)}
          aria-current={activo ? 'page' : undefined}
          className={
            'flex flex-1 flex-col items-center gap-1.5 py-2.5 text-[11px] transition active:scale-95 '
            + (activo ? 'font-semibold text-acento' : 'font-medium text-tenue')
          }
        >
          {/* El ícono se agranda apenas al activarse. Son dos píxeles y es lo
              que hace que el cambio de pestaña se sienta, en vez de que un
              gris pase a naranja sin que pase nada. */}
          <span
            className={
              'flex items-center justify-center transition-transform duration-200 '
              + (activo ? 'scale-110' : '')
            }
          >
            {p.icono}
          </span>
          {p.texto}
        </button>
      );
    }
    // En la computadora, el activo se subraya. Es lo que hace cualquier barra
    // superior y lo que el ojo ya sabe leer; la cápsula rellena ahí arriba
    // parecía un botón apretado, no una sección.
    return (
      <button
        key={p.id}
        onClick={() => alElegir(p.id)}
        aria-current={activo ? 'page' : undefined}
        className={
          'relative flex items-center gap-2 px-3 py-3 text-sm transition-colors duration-150 '
          + (activo ? 'font-semibold ' : 'font-medium ')
          + (activo ? 'text-tinta' : 'text-tenue hover:text-tinta')
        }
      >
        {p.icono}
        {p.texto}
        <span
          aria-hidden="true"
          className={
            'absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-acento transition-opacity duration-150 '
            + (activo ? 'opacity-100' : 'opacity-0')
          }
        />
      </button>
    );
  };

  return (
    <>
      {/* Computadora: arriba. Va PRIMERO en el documento a propósito.
          
          Antes estaba después del contenido y era `sticky`, que solo pega un
          elemento al borde cuando el scroll lo alcanza: puesto al final,
          aparecía abajo de toda la página. Un menú "arriba" que se dibuja
          abajo no es un detalle de estilo, es orden del documento.
          
          El contenido interno se alinea con el de las pantallas (mismo ancho
          máximo y mismo margen lateral) para que el menú y el título queden
          sobre la misma línea vertical. */}
      <nav
        className="sticky top-0 z-40 hidden border-b border-linea bg-panel/85 backdrop-blur-xl sm:block"
        aria-label="Secciones"
      >
        <div className="mx-auto flex max-w-2xl items-center gap-1 px-5">
          <span className="mr-5 py-3">
            <Marca tam="chico" margen="ninguno" />
          </span>
          {pestanas.map((p) => boton(p, false))}
        </div>
      </nav>

      {/* Celular: fija abajo, donde llega el pulgar. Al ser `fixed`, dónde
          esté en el documento no cambia dónde se dibuja. El padding de abajo
          respeta la zona del gesto de inicio en los iPhone sin botón. */}
      <nav
        className={
          // Del color del PANEL y no del fondo. La barra no es parte de la
          // página: está por encima y la página le pasa por abajo. Del mismo
          // color que el fondo quedaba pegada, y la única pista de que era
          // otra cosa era una línea de un píxel.
          //
          // En claro eso es blanco sobre el papel tibio de la página; en
          // oscuro es al revés —el panel es más CLARO que el fondo—, porque
          // en lo oscuro lo que está levantado recibe más luz, no menos. Es
          // el mismo token en los dos modos y cada uno sabe qué significa.
          'fixed inset-x-0 bottom-0 z-40 flex items-center border-t border-linea'
          + ' bg-panel/90 px-2 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-xl sm:hidden'
          // Alto fijo, y no "el que salga": la barra de acción se apoya justo
          // encima con ese mismo número (ALTO_NAV). Si el alto dependiera del
          // contenido, cualquier cambio en el ícono o la letra abriría una
          // ranura entre las dos barras por la que se vería pasar la página.
          + ' h-[calc(var(--alto-nav)+env(safe-area-inset-bottom,0px))]'
        }
        aria-label="Secciones"
      >
        {pestanas.map((p) => boton(p, true))}
      </nav>
    </>
  );
}

// ============================================================================
// LA BARRA DE ACCIÓN FIJA
//
// Para una pantalla con UNA acción que importa: anotar un alumno, confirmar
// un pago, cargar una clase. El botón vivía arriba de todo y, apenas
// scrolleabas tres filas, desaparecía: la acción principal de la pantalla
// dejaba de existir justo cuando terminabas de leer lo que te hacía falta
// para decidirla.
//
// Queda pegada abajo, con el dato que decide a la izquierda —cuánto deben,
// cuánto sale— y el botón a la derecha. Es el patrón de cualquier app de
// reservas y funciona por una razón sola: lo que tenés que saber y lo que
// tenés que hacer quedan juntos y nunca se van de la pantalla.
//
// `conBarra` la levanta por encima de la navegación del celular, que también
// es fija. Dos barras fijas sin saber una de la otra se pisan, y la de abajo
// gana.
// ============================================================================
export function BarraAccion({
  dato,
  bajoDato,
  children,
  conBarra = false,
}: {
  dato?: ReactNode;
  bajoDato?: ReactNode;
  children: ReactNode;      // el botón, o los botones
  conBarra?: boolean;
}) {
  return (
    <div
      className={
        'fixed inset-x-0 z-30 border-t border-linea bg-panel/90 backdrop-blur-xl'
        + ' shadow-barra'
        + (conBarra
          ? ' bottom-[calc(var(--alto-nav)+env(safe-area-inset-bottom,0px))] sm:bottom-0'
          : ' bottom-0')
      }
    >
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:pb-3">
        {(dato || bajoDato) && (
          <div className="min-w-0">
            {dato && (
              <p className="plata truncate text-lg font-bold leading-tight text-tinta">{dato}</p>
            )}
            {bajoDato && <p className="truncate text-xs text-tenue">{bajoDato}</p>}
          </div>
        )}
        {/* Sin un dato al lado, el botón ocupa todo el ancho. */}
        <div
          className={
            dato || bajoDato ? 'flex shrink-0 gap-2' : 'grid flex-1 auto-cols-fr grid-flow-col gap-2'
          }
        >
          {children}
        </div>
      </div>
    </div>
  );
}


// Los íconos son tres formas propias y no una librería: tres dibujos no
// justifican una dependencia, y cualquier set que bajemos va a tener el estilo
// de otro producto.
const svg = 'h-5 w-5 sm:h-4 sm:w-4';

export const IconoHoy = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={svg}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" strokeLinecap="round" />
  </svg>
);

export const IconoGrupos = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={svg}>
    <circle cx="8" cy="9" r="3" />
    <circle cx="16" cy="9" r="3" />
    <path d="M3 19c0-2.8 2.2-5 5-5M21 19c0-2.8-2.2-5-5-5" strokeLinecap="round" />
  </svg>
);

export const IconoCobros = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={svg}>
    <rect x="3" y="6" width="18" height="12" rx="2" />
    <circle cx="12" cy="12" r="2.5" />
  </svg>
);

export const IconoResumen = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={svg}>
    <path d="M4 20V10" strokeLinecap="round" />
    <path d="M10 20V4" strokeLinecap="round" />
    <path d="M16 20v-7" strokeLinecap="round" />
    <path d="M22 20H2" strokeLinecap="round" />
  </svg>
);

export const IconoEscuela = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={svg}>
    <path d="M3 10.5 12 4l9 6.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M5 10v9h14v-9" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M10 19v-5h4v5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconoPerfil = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={svg}>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20c0-3.3 3.1-6 7-6s7 2.7 7 6" strokeLinecap="round" />
  </svg>
);

export const IconoClases = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={svg}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" strokeLinecap="round" />
  </svg>
);

// ============================================================================
// LAS PIEZAS QUE HACEN QUE ESTO SE SIENTA UNA APP Y NO UN SISTEMA
//
// Son cinco y ninguna agrega información: cambian cómo se recorre la misma.
// Juntas son la diferencia entre una tabla con bordes y una lista que se
// puede barrer con el pulgar.
// ============================================================================

// ----------------------------------------------------------------------------
// AVATAR
//
// Antes no había una sola inicial en toda la app, y esa es la razón número uno
// por la que se veía a "sistema de gestión": las listas de personas sin caras
// se leen como filas de una planilla.
//
// El color sale del nombre, así que el mismo alumno tiene siempre el mismo y
// en una lista de doce la variedad de tonos permite encontrar a alguien sin
// leer. La saturación y la luminosidad viven en index.css porque son lo que
// cambia entre modo claro y oscuro.
// ----------------------------------------------------------------------------
function tonoDe(texto: string): number {
  let h = 0;
  for (let i = 0; i < texto.length; i++) h = (h * 31 + texto.charCodeAt(i)) % 360;
  return h;
}

// Dos iniciales como mucho. "María de los Ángeles Pérez" es MP, no MDLAP.
function inicialesDe(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter((p) => p.length > 2);
  const uso = partes.length > 0 ? partes : nombre.trim().split(/\s+/);
  return (uso[0]?.[0] ?? '?').concat(uso.length > 1 ? uso[uso.length - 1][0] : '').toUpperCase();
}

export function Avatar({
  nombre,
  foto,
  tam = 'normal',
  escuela = false,
}: {
  nombre: string;
  foto?: string | null;
  // 'grande' es el del perfil, el único lugar donde la foto es el tema de la
  // pantalla y no un acompañamiento. Antes ese tamaño se conseguía con un
  // scale-150 encima del normal: la foto se agrandaba pero el aro de 1px
  // también, y el círculo quedaba con un borde grueso que ninguno de los
  // otros tiene.
  tam?: 'chico' | 'normal' | 'medio' | 'grande';
  // LAS PERSONAS SON REDONDAS Y LAS ESCUELAS CUADRADAS. En el modal del alumno
  // conviven las dos, una debajo de la otra, y con la misma forma había que leer para
  // saber cuál era cuál. Además un logo casi siempre es cuadrado, y en un círculo
  // perdía las puntas. El radio es proporcional: el mismo dibujo en todos los tamaños.
  escuela?: boolean;
}) {
  const h = tonoDe(nombre);
  // Si la dirección de la foto no carga, se cae a las iniciales. Se reinicia
  // cuando cambia la foto: una dirección nueva merece un intento nuevo.
  const [roto, setRoto] = useState(false);
  useEffect(() => { setRoto(false); }, [foto]);

  const forma = escuela ? 'rounded-[26%] ' : 'rounded-full ';
  const medida =
    tam === 'chico' ? 'h-8 w-8'
      : tam === 'grande' ? 'h-20 w-20'
        : tam === 'medio' ? 'h-12 w-12 sm:h-14 sm:w-14'
        : 'h-10 w-10';

  // Con foto, la foto. Las iniciales son el plan B, no el plan.
  //
  // El plan B tiene que DIBUJARSE, no limitarse a esconder la imagen rota. La
  // versión anterior le ponía display:none al <img> cuando fallaba, y eso deja
  // un hueco: ni foto ni iniciales, un círculo vacío donde va una cara. Ahora
  // el fallo cambia el estado y abajo se dibujan las letras, que es lo que
  // había antes de que existiera la foto.
  if (foto && !roto) {
    return (
      <img
        src={foto}
        alt=""
        // El aro de adentro despega la foto del fondo. Sin él, una foto con
        // el borde claro sobre un panel claro se derrama y el círculo deja de
        // leerse como círculo.
        className={forma + medida + ' shrink-0 object-cover ring-1 ring-tinta/10 ring-inset'}
        // Una dirección de Google puede dejar de funcionar si la persona
        // cambia su foto allá. Lo mismo si el archivo se borró del depósito.
        onError={() => setRoto(true)}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      style={{
        backgroundColor: `hsl(${h} var(--avatar-sat) var(--avatar-fondo))`,
        color: `hsl(${h} var(--avatar-sat) var(--avatar-letra))`,
      }}
      className={
        'flex shrink-0 items-center justify-center font-semibold ' + forma +
        'ring-1 ring-tinta/5 ring-inset ' +
        medida + (
          tam === 'normal' ? ' text-sm'
            : tam === 'chico' ? ' text-xs'
              : tam === 'grande' ? ' text-2xl'
                : ' text-base'
        )
      }
    >
      {inicialesDe(nombre)}
    </span>
  );
}


// ----------------------------------------------------------------------------
// LISTA Y FILA
//
// El cambio más grande de todos. Antes cada elemento era una tarjeta con marco
// y aire alrededor, una debajo de la otra: eso es una tabla disfrazada, y se
// lee como una tabla.
//
// Una app usa renglones pegados, separados por una rayita, **de borde a
// borde**. En el celular la lista rompe el margen de la página (`-mx-5`) y
// toca los dos lados de la pantalla, que es lo que hace que se sienta parte
// del aparato y no un documento adentro de una ventana. En pantalla grande
// vuelve a ser una tarjeta redondeada, porque ahí el borde a borde sería una
// línea de un metro.
// ----------------------------------------------------------------------------
// Una lista no es una caja con filas adentro: es una sucesión de filas.
//
// El contenedor tenía borde, fondo propio y sombra, y ese marco competía con
// las líneas de adentro: dos separadores distintos diciendo lo mismo. Queda
// solo el de adentro.
//
// Y tampoco lleva línea arriba ni abajo. Se la puse un rato para que la
// primera y la última fila no flotaran, y el remedio fue peor: justo arriba
// de cada título de sección quedaban dos rayas paralelas separadas por un
// hueco, una cerrando la lista y otra abriendo la sección. Quien enmarca la
// lista es el título que tiene encima y el que viene después, no un borde.
export function Lista({
  children,
  enPanel = false,
  enHoja = false,
}: {
  children: ReactNode;
  // Adentro de la hoja de una carpeta, que ya es blanca: sin caja propia.
  enHoja?: boolean;
  // Adentro de un bloque blanco, en vez de suelta sobre el fondo. El aire de los
  // costados lo pone la fila y cambia según dónde esté: por eso va como variable.
  enPanel?: boolean;
}) {
  return (
    <ul
      className={
        'anim-escalera divide-y divide-linea '
        + (enPanel
          ? 'overflow-hidden rounded-2xl bg-panel shadow-apoyo [--aire-fila:1.25rem]'
          : enHoja ? '[--aire-fila:1.25rem]'
          : '-mx-5 sm:-mx-2')
      }
    >
      {children}
    </ul>
  );
}

export function Fila({
  avatar,
  foto,
  principal,
  titulo,
  detalle,
  estado,
  valor,
  bajoValor,
  alTocar,
  destacada,
  children,
}: {
  avatar?: string;              // el nombre del que sale la inicial
  foto?: string | null;         // si la persona tiene una
  principal?: ReactNode;        // o algo propio a la izquierda, en vez del avatar
  titulo: ReactNode;
  detalle?: ReactNode;
  estado?: ReactNode;           // la pastilla de estado, debajo del detalle
  valor?: ReactNode;            // lo que va a la derecha: un monto, una hora
  bajoValor?: ReactNode;
  alTocar?: () => void;
  destacada?: boolean;          // la que hay que mirar primero, con fondo propio
  children?: ReactNode;         // lo que cuelga abajo: botones, avisos
}) {
  const cuerpo = (
    <>
      <div className="flex items-center gap-3">
        {principal ?? (avatar !== undefined ? <Avatar nombre={avatar} foto={foto} /> : null)}
        <div className="min-w-0 flex-1">
          {/* Hasta dos renglones, y recién ahí corta. Un grupo que se llama
              "Bachata Influence – Regulares – Jueves" entraba cortado en
              "Bachata Influence – Regulares – Juev…", que es justo donde
              estaba el dato que lo distingue de los otros tres grupos. */}
          <div className="line-clamp-2 font-medium leading-snug text-tinta">{titulo}</div>
          {/* Hasta dos renglones, igual que el título y por lo mismo. Con
              `truncate` entraba uno solo, y cuando el detalle era un
              contenedor flex el navegador ni siquiera ponía los puntos
              suspensivos: cortaba a lo bruto. Un cargo que decía "pagaste
              $21.000 · falta $11.000 · venció el 01/11/2026" se leía
              "...venció el 01/11/" y el alumno perdía justo el dato que
              fue a buscar. */}
          {detalle && (
            <div className="line-clamp-2 text-sm leading-snug text-tenue">{detalle}</div>
          )}
          {/* La pastilla va FUERA del line-clamp de arriba. Adentro sería un
              tercer renglón de un bloque que corta a los dos, así que
              desaparecería justo cuando el detalle es largo —que es cuando
              más falta hace saber en qué estado está la fila—. */}
          {estado && <div className="mt-1.5">{estado}</div>}
        </div>
        {(valor || bajoValor) && (
          <div className="shrink-0 text-right">
            {valor && <div className="plata font-semibold leading-snug text-tinta">{valor}</div>}
            {bajoValor && <div className="text-xs leading-snug text-tenue">{bajoValor}</div>}
          </div>
        )}
        {/* La flechita se corre un poco al pasar el mouse. Es un detalle de dos
            píxeles y es de los que más hacen: dice "esto lleva a algún lado"
            antes de que toques nada. */}
        {alTocar && (
          <svg
            viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
            aria-hidden="true"
            className="h-4 w-4 shrink-0 text-tenue/60 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-acento"
          >
            <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </>
  );

  return (
    <li className={destacada ? 'bg-acento-suave/60' : undefined}>
      {alTocar ? (
        <button
          onClick={alTocar}
          className="group w-full px-5 py-4 text-left transition-colors duration-150 hover:bg-acento-suave/40 active:bg-acento-suave sm:px-[var(--aire-fila,0.5rem)]"
        >
          {cuerpo}
        </button>
      ) : (
        <div className="px-5 py-4 sm:px-[var(--aire-fila,0.5rem)]">{cuerpo}</div>
      )}
    </li>
  );
}


// ----------------------------------------------------------------------------
// UN DATO PARA COPIAR
//
// Un alias o un CBU no se leen: se copian. Mostrarlos como texto suelto deja
// al alumno tipeando veintidós dígitos en la app del banco, que es justo donde
// un error cuesta plata.
//
// El botón confirma por dos segundos y vuelve solo. Sin esa confirmación, en
// el celular no hay forma de saber si el toque entró, y la gente copia tres
// veces por las dudas.
// ----------------------------------------------------------------------------
export function CopiarDato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(valor);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso de portapapeles —pasa en páginas sin https— no se puede
      // hacer nada por el usuario salvo dejarle el dato a mano para que lo
      // seleccione. Que no sea un error en la cara.
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 border-b border-linea py-2.5 last:border-0">
      <div className="min-w-0">
        <p className="text-xs text-tenue">{etiqueta}</p>
        {/* Entero, aunque ocupe dos renglones: si no se puede copiar, hay que
            poder leerlo, y con puntos suspensivos no se puede. */}
        <p className="font-mono text-sm leading-snug text-tinta [overflow-wrap:anywhere]">{valor}</p>
      </div>
      <button
        type="button"
        onClick={copiar}
        className="min-h-9 shrink-0 rounded-full bg-acento-suave px-3.5 text-sm font-semibold text-acento transition hover:brightness-[0.97] active:scale-[0.97]"
      >
        {copiado ? 'Copiado' : 'Copiar'}
      </button>
    </div>
  );
}


// ----------------------------------------------------------------------------
// EL MODO CLARO Y EL OSCURO
//
// Tres opciones y no un interruptor de dos. "Como el sistema" tiene que
// existir y tiene que ser elegible: para mucha gente es lo correcto —el
// celular se pone oscuro de noche solo— y sin esa opción, quien alguna vez
// tocó el control queda atado a su elección para siempre.
//
// El claro es el que viene puesto. La paleta está construida sobre papel
// cálido y terracota, y eso es lo que la distingue de cualquier panel de
// administración; en oscuro ese papel desaparece.
// ----------------------------------------------------------------------------
export function SelectorDeTema() {
  const [tema, setTema] = useState<Tema>(() => temaGuardado());

  return (
    <div>
      <p className="mb-2 text-sm text-tenue">Cómo se ve la app</p>
      <Opciones<Tema>
        valor={tema}
        alElegir={(t) => { setTema(t); guardarTema(t); }}
        opciones={[
          { valor: 'claro', texto: 'Claro' },
          { valor: 'oscuro', texto: 'Oscuro' },
          { valor: 'sistema', texto: 'Como el sistema' },
        ]}
      />
    </div>
  );
}


// ----------------------------------------------------------------------------
// HOJA — el formulario que sube desde abajo
//
// Antes los formularios se abrían ADENTRO de la página y empujaban todo lo de
// abajo. Eso tiene dos problemas: perdés de vista dónde estabas, y la pantalla
// cambia de alto de golpe mientras la estás mirando.
//
// Una hoja tapa lo de atrás sin borrarlo, y al cerrarse devuelve la pantalla
// intacta. En el celular sube desde abajo —queda al alcance del pulgar—; en
// pantalla grande es un cuadro centrado, porque una hoja pegada al borde
// inferior de un monitor queda lejísimos del ojo.
// ----------------------------------------------------------------------------
export function Hoja({
  titulo,
  alCerrar,
  children,
}: {
  titulo: string;
  alCerrar: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') alCerrar();
    }
    document.addEventListener('keydown', tecla);
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', tecla);
      document.body.style.overflow = antes;
    };
  }, [alCerrar]);

  return (
    <div
      className="anim-aparecer fixed inset-0 z-50 flex items-end justify-center bg-velo backdrop-blur-md sm:items-center sm:p-5"
      onClick={alCerrar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
        className="anim-subir max-h-[90vh] w-full overflow-y-auto rounded-t-3xl border-t border-contorno bg-panel shadow-tapa sm:max-w-lg sm:rounded-3xl sm:border"
      >
        {/* El tirador. No hace nada: está porque es lo que le dice a cualquiera
            que esto es una hoja y que se cierra tirándola para abajo. */}
        <div className="flex justify-center pt-3 sm:hidden">
          <div className="h-1.5 w-11 rounded-full bg-linea" />
        </div>

        {/* El encabezado se pega arriba: en una hoja larga —el recortador, un
            formulario con seis campos— perder el título al scrollear te deja
            sin saber qué estás completando. */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-contorno bg-panel/90 px-5 pb-3 pt-4 backdrop-blur-xl">
          <h2 className="text-lg font-bold tracking-tight text-tinta">{titulo}</h2>
          <button
            onClick={alCerrar}
            aria-label="Cerrar"
            className="-mr-1 rounded-full p-1.5 text-tenue transition hover:bg-acento-suave hover:text-tinta"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5">{children}</div>
      </div>
    </div>
  );
}


// ----------------------------------------------------------------------------
// ESQUELETO
//
// Reemplaza a la palabra "Buscando…". No es cosmético: un texto que dice
// "buscando" no te anticipa nada, y cuando llegan los datos la pantalla salta.
// El esqueleto ocupa desde el principio el lugar y la forma de lo que viene,
// así que cuando aparece el contenido no se mueve nada.
// ----------------------------------------------------------------------------
// El reflejo que recorre cada bloque. Va como constante y no suelto en cada
// div porque son cuatro clases largas repetidas cinco veces.
const brillo =
  'bg-linea bg-[linear-gradient(90deg,transparent,var(--color-panel),transparent)] ' +
  'bg-[length:200%_100%] [animation:brillo_1.6s_ease-in-out_infinite] ' +
  'motion-reduce:animate-none';

export function Esqueleto({ filas = 3 }: { filas?: number }) {
  return (
    <div className="-mx-5 divide-y divide-linea sm:-mx-2">
      {Array.from({ length: filas }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-5 py-4 sm:px-2">
          <div className={`h-10 w-10 shrink-0 rounded-full ${brillo}`} />
          <div className="min-w-0 flex-1">
            {/* Anchos distintos en cada fila. Tres bloques idénticos se leen
                como un patrón decorativo; irregulares se leen como texto que
                todavía no llegó. */}
            <div className={`h-3.5 rounded ${brillo}`} style={{ width: `${34 + i * 9}%` }} />
            <div className={`mt-2 h-3 rounded ${brillo}`} style={{ width: `${48 - i * 6}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}


// ----------------------------------------------------------------------------
// SEGMENTOS — las solapas de adentro de una pantalla
//
// Para cortar una pantalla larga en dos vistas que compiten por el mismo
// lugar. No es lo mismo que la navegación de abajo: aquella te lleva a otra
// parte de la app, esta cambia qué estás mirando sin moverte.
//
// SON LAS PESTAÑAS DE UNA CARPETA (23/12/2026). La elegida es blanca y sale de la
// hoja de abajo, que es `Interior`: van siempre juntas. Se probaron antes pastillas en
// una bandeja y títulos subrayados, y ninguna de las dos decía qué contenido era de
// cada una. Acá es un solo papel.
//
// Necesitan color atrás, porque blanco sobre el fondo de la app no se ve. Se lo da el
// encabezado, que con `apoya` sigue para abajo por atrás de la hoja.
//
// LA PESTAÑA SE DESLIZA de una a otra: es lo que dice que son hermanas. Se mide porque
// cada nombre tiene su ancho, y de nuevo cuando llega un número o carga la letra.
// ----------------------------------------------------------------------------
export function Segmentos<T extends string>({
  valor,
  opciones,
  alElegir,
  chico = false,
}: {
  valor: T;
  chico?: boolean;           // en los teléfonos de la portada, más angostos que uno real
  // `espera`: lo que cuenta está esperando que alguien haga algo. El número va en
  // ámbar, que en toda la app quiere decir eso, y se ve aunque la solapa no esté abierta.
  opciones: { id: T; texto: string; cuantos?: number; espera?: boolean }[];
  alElegir: (id: T) => void;
}) {
  const fila = useRef<HTMLDivElement>(null);
  const [hoja, setHoja] = useState<{ x: number; ancho: number; alFinal: boolean } | null>(null);

  useLayoutEffect(() => {
    const caja = fila.current;
    if (!caja) return;
    const medir = () => {
      const activa = caja.querySelector<HTMLElement>('[aria-current="true"]');
      if (!activa) return;
      const x = activa.offsetLeft;
      // Si termina casi en el borde se estira hasta ahí: entre la curva de la pestaña y
      // la de la hoja quedaba un pico.
      const total = caja.scrollWidth;
      const alFinal = x + activa.offsetWidth > total - 40;
      const ancho = alFinal ? total - x : activa.offsetWidth;
      // Si la fila se desliza, que la de la punta se vea entera.
      if (alFinal) caja.scrollLeft = total;
      else if (x === 0) caja.scrollLeft = 0;
      setHoja((h) => (h && h.x === x && h.ancho === ancho && h.alFinal === alFinal ? h : { x, ancho, alFinal }));
    };
    medir();
    const ojo = new ResizeObserver(medir);
    ojo.observe(caja);
    for (const b of Array.from(caja.querySelectorAll('button'))) ojo.observe(b);
    return () => ojo.disconnect();
  }, [valor, opciones.length]);

  const alPrincipio = hoja?.x === 0;
  const tres = opciones.length > 2;

  return (
    <div className="relative z-10">
      <div
        ref={fila}
        className="relative flex h-13 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {hoja && (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 rounded-t-[1.125rem] bg-panel transition-[transform,width] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
            style={{ width: hoja.ancho, transform: `translateX(${hoja.x}px)` }}
          >
            {/* Las dos curvas de abajo, que la pegan a la hoja. */}
            {!alPrincipio && <Curva lado="izquierda" />}
            {!hoja.alFinal && <Curva lado="derecha" />}
          </span>
        )}
        {opciones.map((o) => {
          const activa = o.id === valor;
          return (
            <button
              key={o.id}
              type="button"
              aria-current={activa ? 'true' : undefined}
              onClick={() => alElegir(o.id)}
              className={
                'relative flex shrink-0 items-center whitespace-nowrap tracking-[-0.02em] transition-colors duration-150 '
                + (chico ? '' : 'sm:gap-2 sm:px-6 sm:text-lg ')
                // Con tres, en el celular van más apretadas: "A confirmar 12" y "Te
                // deben 10" no entraban. Donde ni así entran, la fila se desliza.
                + (tres || chico ? 'gap-1 px-2 text-[0.9375rem] ' : 'gap-2 px-5 text-[1.0625rem] ')
                + (activa ? 'font-bold text-acento' : 'font-semibold text-acento/85 hover:text-acento')
              }
            >
              {o.texto}
              {/* El cero no se dice: una solapa vacía se ve vacía al abrirla, y un 0 al
                  lado de "A confirmar" parecía algo para atender. */}
              {o.cuantos !== undefined && o.cuantos > 0 && (
                <span
                  className={
                    'inline-flex h-[1.375rem] min-w-[1.375rem] items-center justify-center rounded-full px-1.5 text-xs font-bold leading-none tracking-normal tabular-nums transition-colors duration-150 '
                    + (activa ? 'bg-acento text-sobre-acento'
                      : o.espera ? 'bg-espera-suave text-espera ring-1 ring-inset ring-espera/25'
                      : 'bg-panel/75 text-acento')
                  }
                >
                  {o.cuantos}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {/* La hoja tiene las cuatro puntas redondas. Con una pestaña en la punta, esa va
          derecha: se tapa la curva. */}
      {alPrincipio && <span aria-hidden="true" className="absolute left-0 top-full -mt-px h-6 w-6 bg-panel" />}
      {hoja?.alFinal && <span aria-hidden="true" className="absolute right-0 top-full -mt-px h-6 w-6 bg-panel" />}
    </div>
  );
}

function Curva({ lado }: { lado: 'izquierda' | 'derecha' }) {
  const izquierda = lado === 'izquierda';
  return (
    <span
      className={'absolute bottom-0 h-3.5 w-3.5 ' + (izquierda ? '-left-3.5' : '-right-3.5')}
      style={{
        background: `radial-gradient(circle at ${izquierda ? '0' : '100%'} 0, transparent 0.84rem, var(--color-panel) 0.875rem)`,
      }}
    />
  );
}

// La hoja de la carpeta. Siempre abajo de `Segmentos`, y siempre está: aunque se esté
// cargando o no haya nada, una pestaña sin hoja queda en el aire.
//
// Adentro no van tarjetas. Una caja blanca adentro de otra, o una celeste, es ruido:
// lo que hay que separar se separa con una línea (ver `Partes`).
export function Interior({ children }: { children: ReactNode }) {
  return (
    <div className="anim-aparecer relative rounded-[1.375rem] bg-panel p-5 shadow-[0_8px_24px_rgb(35_32_28/0.07)]">
      {children}
    </div>
  );
}

// Varias partes adentro de la hoja, o de un panel, separadas por una línea de borde a borde.
export function Partes({ children }: { children: ReactNode }) {
  return (
    // El primer mes no necesita su aire de arriba: ya está el de la hoja.
    <div className="-mx-5 -mb-5 divide-y divide-linea overflow-hidden rounded-b-[inherit] [&>section:first-child>button]:pt-0">
      {children}
    </div>
  );
}


// ----------------------------------------------------------------------------
// SUBRAYADAS — las solapas de todos los días
//
// Lo mismo que `Segmentos`, con menos presencia: títulos con una raya que se desliza de
// uno a otro, sobre el fondo común. Las llevan la lista de grupos y el detalle de uno.
//
// LA CARPETA QUEDA PARA COBROS, a propósito: es la pantalla de la plata y tiene que
// resaltar. Si todas la llevan, no resalta ninguna.
//
// DOS TAMAÑOS, y dicen dónde estás (24/12/2026). Grandes en la lista de grupos, que es la
// madre; `deAdentro` en el detalle de uno. Estaban al revés, y el detalle llamaba más la
// atención que la lista de la que se venía.
// ----------------------------------------------------------------------------
export function Subrayadas<T extends string>({
  valor,
  opciones,
  alElegir,
  deAdentro = false,
}: {
  valor: T;
  // Las de adentro de algo: letra más chica, raya más fina y el número suelto.
  deAdentro?: boolean;
  opciones: { id: T; texto: string; cuantos?: number }[];
  alElegir: (id: T) => void;
}) {
  const fila = useRef<HTMLDivElement>(null);
  const [raya, setRaya] = useState<{ x: number; ancho: number } | null>(null);
  // "Regulares", "Formaciones" y "Particulares" en grande y con su globito no entran en un
  // celular. Va a lo ancho, y sólo la que se mira dice cuántos tiene.
  const justas = !deAdentro && opciones.length > 2;

  useLayoutEffect(() => {
    const caja = fila.current;
    if (!caja) return;
    const medir = () => {
      const activa = caja.querySelector<HTMLElement>('[aria-current="true"]');
      if (!activa) return;
      const x = activa.offsetLeft;
      const ancho = activa.offsetWidth;
      setRaya((r) => (r && r.x === x && r.ancho === ancho ? r : { x, ancho }));
    };
    medir();
    const ojo = new ResizeObserver(medir);
    for (const b of Array.from(caja.querySelectorAll('button'))) ojo.observe(b);
    return () => ojo.disconnect();
  }, [valor, opciones.length]);

  return (
    <div className="-mt-3 mb-5 border-b-2 border-linea">
      {/* Dos píxeles más abajo, para que la raya pise la línea y no quede apoyada arriba. */}
      <div
        ref={fila}
        className={
          'relative -mb-0.5 flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden '
          + (deAdentro ? 'gap-6' : justas ? 'gap-2.5 max-sm:justify-between sm:gap-8' : 'gap-6 sm:gap-8')
        }
      >
        {opciones.map((o) => {
          const activa = o.id === valor;
          return (
            <button
              key={o.id}
              type="button"
              aria-current={activa ? 'true' : undefined}
              onClick={() => alElegir(o.id)}
              className={
                'flex shrink-0 items-center whitespace-nowrap pb-1 transition-colors duration-150 '
                + (deAdentro
                  ? 'min-h-11 gap-1.5 text-[0.9375rem] font-semibold tracking-[-0.01em] '
                  : 'min-h-12 gap-2 text-[1.0625rem] font-bold tracking-[-0.02em] sm:text-lg '
                    + (justas ? 'max-[374px]:gap-1.5 max-[374px]:text-base ' : ''))
                + (activa ? 'text-acento' : 'text-tenue hover:text-tinta')
              }
            >
              {o.texto}
              {o.cuantos !== undefined && o.cuantos > 0 && (
                <span
                  className={deAdentro
                    ? 'text-[0.8125rem] leading-none tracking-normal tabular-nums opacity-70'
                    : (justas && !activa ? 'hidden sm:inline-flex ' : 'inline-flex ')
                      + 'h-[1.375rem] min-w-[1.375rem] items-center justify-center rounded-full px-1.5 text-xs leading-none tracking-normal tabular-nums transition-colors duration-150 '
                      + (activa ? 'bg-acento text-sobre-acento' : 'bg-linea/70 text-tenue')}
                >
                  {o.cuantos}
                </span>
              )}
            </button>
          );
        })}
        {raya && (
          <span
            aria-hidden="true"
            className={'absolute bottom-0 left-0 rounded-t-full bg-acento transition-[transform,width] duration-250 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none '
              + (deAdentro ? 'h-0.5' : 'h-1')}
            style={{ width: raya.ancho, transform: `translateX(${raya.x}px)` }}
          />
        )}
      </div>
    </div>
  );
}


// ----------------------------------------------------------------------------
// CHIP DE FECHA
//
// El lugar del avatar, cuando la fila no es una persona sino un día. En una
// lista de clases el dato que se busca con el ojo es la fecha, no el título:
// "¿cuándo es la próxima?" se contesta mirando una columna de números, no
// leyendo renglones.
// ----------------------------------------------------------------------------
export const DIA_CORTO = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

// Es la hojita del calendario en chico, para un renglón.
export function ChipFecha({ iso, apagado = false }: { iso: string; apagado?: boolean }) {
  const [a, m, d] = iso.split('-').map(Number);
  const dow = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  return (
    <span
      aria-hidden="true"
      className={
        'flex h-12 w-11 shrink-0 flex-col overflow-hidden rounded-lg text-center ring-1 ring-inset '
        + (apagado ? 'bg-fondo ring-linea' : 'bg-panel shadow-apoyo ring-contorno')
      }
    >
      <span
        className={
          'py-0.5 text-[11px] font-semibold leading-tight '
          + (apagado ? 'bg-linea/70 text-tenue' : 'bg-acento text-sobre-acento')
        }
      >
        {DIA_CORTO[dow]}
      </span>
      <span
        className={
          'plata flex flex-1 items-center justify-center text-lg font-bold leading-none tracking-[-0.03em] '
          + (apagado ? 'text-tenue' : 'text-tinta')
        }
      >
        {d}
      </span>
    </span>
  );
}
