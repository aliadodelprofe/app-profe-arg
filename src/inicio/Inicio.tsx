// ============================================================================
// LA PUERTA DE ENTRADA
//
// Lo que ve alguien que llega sin saber qué es esto. Hasta hace poco la raíz
// servía la app de la comunidad —otro producto, contra otra base— y eso no era
// solo desprolijo: cualquier redirección de autenticación que se cayera al
// destino de respaldo dejaba al usuario adentro del producto equivocado.
//
// LE HABLA A DOS PERSONAS, Y NO SON LA MISMA.
//
// La primera versión le hablaba solo al profesor, y eso deja afuera a la
// mayoría: por cada profe hay veinte alumnos, y el alumno llega acá por un
// enlace que le mandaron, sin saber qué es. Si la página le habla a otro, se
// va. Así que el cuerpo son dos bloques gemelos, uno para cada uno, con lo que
// esa persona gana — no con lo que la app tiene.
//
// Y ES CORTA A PROPÓSITO.
//
// Nadie lee una landing: la barre con la vista. Cada punto entra en un
// renglón. Lo que no entra en un renglón no lo lee nadie, así que no está.
//
// QUÉ DICE Y QUÉ NO.
//
// Nada que la app no haga hoy. Ni "crecé tu academia", ni "la plataforma
// líder", ni funciones que están en la lista de pendientes. Cada punto de acá
// corresponde a algo que efectivamente pasa: las clases las crea
// asegurar_clases(), los cargos asegurar_cargos(), el estado de cuenta sale de
// student_account. El día que uno deje de ser cierto, esta pantalla miente.
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Boton, BotonSecundario, Marca, Onda, Dato, Lista, Fila, Etiqueta, Medidor,
  Barritas, Indicador,
} from '../comun/ui';
import { Logotipo } from '../comun/Logotipo';

function ir(donde: string) {
  window.location.href = donde;
}

// ----------------------------------------------------------------------------
// LO QUE ENTRA CUANDO LLEGA A LA PANTALLA
//
// Un bloque envuelto acá arranca invisible y se revela cuando el scroll lo
// alcanza. No es adorno: es lo que hace que una página larga se lea como un
// recorrido en vez de como un volcado. El usuario baja y la página le va
// contestando.
//
// El observador se desconecta después de la primera vez. Si no, una sección
// que entra y sale de cuadro parpadearía cada vez que uno sube y baja, y eso
// no es diseño: es mareo.
//
// Y si el navegador no tiene IntersectionObserver —uno muy viejo— el bloque se
// muestra de una. Una animación que no se puede correr no puede ser la razón
// por la que alguien no ve la mitad de la página.
// ----------------------------------------------------------------------------
function Aparece({ children, demora = 0 }: { children: ReactNode; demora?: number }) {
  const caja = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (e.isIntersecting) {
            setVisible(true);
            obs.disconnect();
          }
        }
      },
      // Un poco adentro del borde: el bloque se revela cuando ya se ve de
      // verdad, no cuando asoma un píxel abajo de todo.
      { rootMargin: '0px 0px -12% 0px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={caja}
      className={'revelar' + (visible ? ' visible' : '')}
      style={{ animationDelay: `${demora}ms` }}
    >
      {children}
    </div>
  );
}

const icono = 'h-[18px] w-[18px]';

const IconoCalendario = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={icono}>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" strokeLinecap="round" />
  </svg>
);
const IconoPlata = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={icono}>
    <rect x="2.5" y="6" width="19" height="12" rx="2" />
    <circle cx="12" cy="12" r="2.5" />
  </svg>
);
const IconoGente = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={icono}>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" strokeLinecap="round" />
    <path d="M17 11.5a3 3 0 1 0-1.6-5.5M18 20c0-2.2-.7-3.9-1.9-5" strokeLinecap="round" />
  </svg>
);
const IconoReloj = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={icono}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" strokeLinecap="round" />
  </svg>
);
const IconoCheck = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={icono}>
    <path d="M4 12.5l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const IconoCopiar = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={icono}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V5a2 2 0 0 1 2-2h8" strokeLinecap="round" />
  </svg>
);

// Un renglón de un bloque. Ícono, y una frase que entra de una pasada.
function Renglon({ icono: ic, children }: { icono: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 shrink-0 text-acento">{ic}</span>
      <span className="text-[0.9375rem] leading-snug text-tinta">{children}</span>
    </li>
  );
}

// Uno de los dos bloques. Son gemelos a propósito: nadie es el principal.
function Bloque({
  para,
  titulo,
  children,
  accion,
  adonde,
  primario,
}: {
  para: string;
  titulo: string;
  children: ReactNode;
  accion: string;
  adonde: string;
  primario: boolean;
}) {
  return (
    <div className="flex h-full flex-col gap-4 rounded-3xl bg-fondo p-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-acento">
          {para}
        </p>
        <h2 className="mt-1.5 text-2xl font-bold tracking-[-0.02em] text-tinta">
          {titulo}
        </h2>
      </div>
      <ul className="flex flex-col gap-3">{children}</ul>
      <div className="mt-1">
        {primario
          ? <Boton onClick={() => ir(adonde)}>{accion}</Boton>
          : <BotonSecundario onClick={() => ir(adonde)}>{accion}</BotonSecundario>}
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------
// LA VITRINA — la app, no un dibujo de la app
//
// Una landing de una aplicación donde no se ve la aplicación le pide a la
// persona que confíe en una descripción. Y la objeción de quien llega acá no
// es si la idea sirve: es si esto está terminado o es el proyecto de alguien.
// Eso se contesta mostrando, no explicando.
//
// LO DE ADENTRO SON LOS COMPONENTES DE VERDAD. `Dato`, `Lista`, `Fila` y
// `Etiqueta` son los mismos que dibujan la pantalla de cobros, importados de
// `comun/ui`. No es una maqueta parecida: es la app, con datos de ejemplo.
//
// Y eso importa más allá de la honestidad. Una maqueta dibujada a mano se
// desactualiza el día que cambia un componente, y nadie se entera hasta que
// un profesor nota que la página promete algo que la app ya no se ve así.
// Esto no se puede desactualizar: si mañana la fila cambia, cambia acá.
//
// Los montos y los nombres son inventados, claro. Lo que no está inventado es
// ninguna de las formas.
// ----------------------------------------------------------------------------
function Vitrina({ escuela, children }: { escuela: string; children: ReactNode }) {
  const iniciales = escuela
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('');
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none overflow-hidden rounded-[2rem] border border-contorno bg-fondo shadow-flota"
    >
      {/* El encabezado de adentro de una escuela: manda la escuela, no Tadán.
          Es la misma regla que rige la app, y acá además cuenta sola cómo
          funciona el producto. */}
      <div className="flex items-center gap-2.5 border-b border-linea bg-panel px-4 py-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tinta text-[0.625rem] font-bold text-panel">
          {iniciales}
        </span>
        <span className="truncate text-sm font-medium text-tinta">{escuela}</span>
      </div>
      <div className="px-4 pb-5 pt-1">{children}</div>
    </div>
  );
}

// Cada vitrina contesta UNA pregunta, la misma que contesta esa pantalla en la
// app. No son capturas de todo: son el pedazo por el que alguien entra.
function VitrinaCobros() {
  return (
    <Vitrina escuela="Bachata Academy">
      <Dato valor="$ 24.000" al="te deben hoy · 3 alumnos" />
      <div className="mt-4">
        <Lista>
          <Fila
            avatar="Lucía Moreno" titulo="Lucía Moreno"
            detalle="debe desde el 10/12"
            estado={<Etiqueta tono="alerta">Vencida</Etiqueta>}
            valor="$ 12.000"
          />
          <Fila
            avatar="Nicolás Paz" titulo="Nicolás Paz"
            detalle="avisó el 12/12"
            estado={<Etiqueta tono="espera">Esperando</Etiqueta>}
            valor="$ 8.000"
          />
          <Fila
            avatar="Caro Díaz" titulo="Caro Díaz"
            detalle="pagó el 08/12"
            estado={<Etiqueta tono="ok">Al día</Etiqueta>}
            valor="$ 0"
          />
        </Lista>
      </div>
    </Vitrina>
  );
}

function VitrinaResumen() {
  return (
    <Vitrina escuela="Bachata Academy">
      <Dato valor="$ 186.000" al="entraron en diciembre">
        <p className="mt-2 text-sm text-tenue">$ 23.000 más que en noviembre (+14%).</p>
      </Dato>
      <Barritas
        datos={[
          { clave: 'ago', valor: 121000, etiqueta: '08', titulo: 'agosto' },
          { clave: 'sep', valor: 134000, etiqueta: '09', titulo: 'septiembre' },
          { clave: 'oct', valor: 128000, etiqueta: '10', titulo: 'octubre' },
          { clave: 'nov', valor: 163000, etiqueta: '11', titulo: 'noviembre' },
          { clave: 'dic', valor: 186000, etiqueta: '12', titulo: 'diciembre' },
        ]}
        elegida="dic"
      />
      <div className="mt-5">
        <Medidor titulo="De lo que vencía en diciembre" derecha="88%" porcentaje={88} />
        <Medidor titulo="Presentismo del mes" derecha="81%" porcentaje={81} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Indicador valor={18} al="clases dictadas" />
        <Indicador valor={24} al="alumnos activos" />
      </div>
    </Vitrina>
  );
}

function VitrinaCuenta() {
  return (
    <Vitrina escuela="Bachata Academy">
      <Dato valor="$ 12.000" al="tenés para pagar">
        <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-alerta">
          1 cuota vencida el 10/12
        </p>
      </Dato>
      <div className="mt-4">
        <Lista>
          <Fila
            titulo="Cuota diciembre 2026"
            detalle="venció el 10/12"
            estado={<Etiqueta tono="alerta">Vencida</Etiqueta>}
            valor="$ 12.000"
            principal={<span />}
          />
          <Fila
            titulo="Cuota noviembre 2026"
            detalle="avisaste el 12/11"
            estado={<Etiqueta tono="espera">Esperando</Etiqueta>}
            valor="$ 12.000"
            principal={<span />}
          />
          <Fila
            titulo="Cuota octubre 2026"
            detalle="pagada el 08/10"
            estado={<Etiqueta tono="ok">Pagada</Etiqueta>}
            valor="$ 0"
            principal={<span />}
          />
        </Lista>
      </div>
    </Vitrina>
  );
}

export default function Inicio() {
  return (
    // ----------------------------------------------------------------------
    // CUATRO FRANJAS, SEPARADAS POR ONDAS
    //
    // Antes era una sola columna sobre un fondo: todo el contenido a la misma
    // distancia del ojo, y la página se terminaba porque se acababa el texto.
    // Ahora pasa por cuatro superficies —papel, blanco, papel, terracota— y
    // cada cambio llega con una onda.
    //
    // La onda no es decoración sola: marca que empieza otra cosa. Por eso van
    // justo donde cambia el color, y no repartidas "cada tanto" para que
    // quede lindo. Una onda entre dos franjas del mismo color no separa nada.
    // ----------------------------------------------------------------------
    <div className="min-h-screen bg-fondo">

      {/* ---------------------------------------------- 1. EL ENCABEZADO */}
      <section className="relative overflow-hidden bg-fondo">
        {/* LAS FORMAS

            Manchas de color muy difuminadas, moviéndose despacio. No dibujan
            nada ni quieren decir nada: le sacan a la página el aire de
            documento. Van en una capa aparte, sin eventos y sin lugar en el
            texto, así que ningún lector de pantalla las anuncia.

            Difuminadas y no nítidas porque una forma nítida compite con el
            título; así quedan como luz y no como objeto. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="flota-a absolute -left-24 -top-28 h-80 w-80 rounded-full bg-acento/25 blur-3xl" />
          <div className="flota-b absolute -right-28 top-16 h-72 w-72 rounded-full bg-ok/20 blur-3xl" />
          <div className="flota-c absolute left-1/4 top-72 h-64 w-64 rounded-full bg-acento/15 blur-3xl" />

          {/* EL CORTE DE ABAJO, QUE SE VEÍA COMO UNA RAYA.

              Las manchas viven adentro de una caja que las recorta, porque si
              no se desbordarían a los costados y aparecería una barra de
              scroll horizontal. Pero recortar un difuminado deja un borde
              recto: justo lo que un difuminado no tiene, y por eso saltaba a
              la vista como una línea cruzando la pantalla.

              Este degradado disuelve el color contra el fondo antes de llegar
              al final de la franja. Donde la caja corta, ya no hay nada que
              cortar. */}
          <div className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-b from-transparent to-fondo" />
        </div>

        <div className="relative mx-auto w-full max-w-5xl px-5 pb-24 pt-8">
          {/* El encabezado entra escalonado: marca, título, bajada, botones.
              Cada pieza un pelito después que la anterior, así la página se
              arma a la vista en vez de aparecer entera de golpe. */}
          <Aparece>
            <Marca tam="grande" margen="ninguno" />
          </Aparece>

          <div className="mt-14 grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-16">
            <div>
              <Aparece demora={120}>
                <h1 className="text-pretty text-[2.75rem] font-bold leading-[1] tracking-[-0.04em] text-tinta sm:text-[3.5rem]">
                  Tus clases
                  <br />
                  en orden.
                  <br />
                  <span className="text-acento">Tu plata también.</span>
                </h1>
              </Aparece>

              <Aparece demora={260}>
                <p className="mt-6 text-pretty text-lg leading-snug text-tenue">
                  La app del profe y la de sus alumnos, mirando la misma cuenta.
                </p>
              </Aparece>

              <Aparece demora={380}>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Boton onClick={() => ir('/profe')}>Doy clases</Boton>
                  <BotonSecundario onClick={() => ir('/alumno')}>Tomo clases</BotonSecundario>
                </div>
              </Aparece>
            </div>

            {/* En el celular la vitrina va DEBAJO del texto y no arriba: el
                que llega quiere saber qué es esto antes de ver cómo se ve, y
                una imagen antes del título lo obliga a scrollear para
                enterarse. En escritorio hay lugar para las dos cosas a la vez
                y van una al lado de la otra. */}
            <div>
              <Aparece demora={500}>
                <div className="mx-auto max-w-sm lg:max-w-none">
                  <VitrinaCobros />
                </div>
              </Aparece>
            </div>
          </div>
        </div>
      </section>

      <Onda desde="var(--color-fondo)" hasta="var(--color-panel)" alto="h-14 sm:h-20" />

      {/* ------------------------------------------------ 2. LOS DOS BLOQUES

          Gemelos: mismo tamaño, misma forma, misma cantidad de renglones. Que
          uno fuera más grande diría que el otro es el invitado. */}
      <section className="bg-panel">
        <div className="mx-auto w-full max-w-4xl px-5 pb-24 pt-12">
          <Aparece>
            <div className="flex flex-col gap-4 sm:flex-row sm:gap-5 [&>*]:flex-1">
              <Bloque
                para="Si das clases"
                titulo="No persigas la plata"
                accion="Entrar como profe"
                adonde="/profe"
                primario
              >
                <Renglon icono={IconoCalendario}>Las clases del mes se crean solas.</Renglon>
                <Renglon icono={IconoPlata}>Los cobros, también.</Renglon>
                <Renglon icono={IconoGente}>Ves quién te debe y desde cuándo.</Renglon>
                <Renglon icono={IconoCheck}>Confirmás una transferencia de un toque.</Renglon>
              </Bloque>

              <Bloque
                para="Si tomás clases"
                titulo="Enterate sin preguntar"
                accion="Entrar como alumno"
                adonde="/alumno"
                primario={false}
              >
                <Renglon icono={IconoReloj}>Cuándo es la próxima y dónde.</Renglon>
                <Renglon icono={IconoCheck}>Qué vimos la clase pasada.</Renglon>
                <Renglon icono={IconoPlata}>Qué debés hoy y qué todavía no.</Renglon>
                <Renglon icono={IconoCopiar}>El alias de tu profe, listo para copiar.</Renglon>
              </Bloque>
            </div>
          </Aparece>
        </div>
      </section>

      {/* ------------------------------------------- 2b. LO QUE HAY ADENTRO

          Dos pantallas más, una de cada lado. Después de los dos bloques y no
          antes: primero hay que entender para quién es esto, y recién después
          interesa cómo se ve.

          El epígrafe de cada una dice la PREGUNTA que esa pantalla contesta,
          no la función que tiene. "Cómo viene el mes" le habla a alguien; "panel
          de métricas" no le habla a nadie. */}
      <section className="bg-panel pb-4">
        <div className="mx-auto w-full max-w-4xl px-5">
          <Aparece>
            <div className="grid gap-10 sm:grid-cols-2 sm:gap-8">
              <div>
                <div className="mx-auto max-w-sm sm:max-w-none">
                  <VitrinaResumen />
                </div>
                <p className="mt-5 text-xs font-semibold uppercase tracking-[0.08em] text-acento">
                  Si das clases
                </p>
                <h3 className="mt-1.5 text-xl font-bold tracking-[-0.02em] text-tinta">
                  Cómo viene el mes
                </h3>
                <p className="mt-1.5 text-[0.9375rem] leading-snug text-tenue">
                  Cuánto entró, cuánto de lo que vencía cobraste, cuántas clases
                  diste y cuánta gente te fue.
                </p>
              </div>

              <div>
                <div className="mx-auto max-w-sm sm:max-w-none">
                  <VitrinaCuenta />
                </div>
                <p className="mt-5 text-xs font-semibold uppercase tracking-[0.08em] text-acento">
                  Si tomás clases
                </p>
                <h3 className="mt-1.5 text-xl font-bold tracking-[-0.02em] text-tinta">
                  Sin preguntar cuánto debés
                </h3>
                <p className="mt-1.5 text-[0.9375rem] leading-snug text-tenue">
                  Lo vencido, lo que avisaste y lo que ya está pagado. Cada cosa
                  con su color y su nombre.
                </p>
              </div>
            </div>
          </Aparece>
        </div>
      </section>

      <Onda desde="var(--color-panel)" hasta="var(--color-fondo)" espejada alto="h-14 sm:h-20" />

      {/* -------------------------------------------------- 3. CÓMO ARRANCA

          La objeción real no es si sirve: es cuánto trabajo es ponerla en
          marcha, porque esta persona ya migró datos a algo una vez y le llevó
          un fin de semana. Tres pasos, y ninguno dice "importá". */}
      <section className="bg-fondo">
        {/* Más angosta que la de los dos bloques, a propósito: esto es una
            lista vertical de tres renglones cortos, y estirada a lo ancho de
            la pantalla queda un número a la izquierda, cuatro palabras y
            medio metro de vacío. */}
        <div className="mx-auto w-full max-w-2xl px-5 pb-24 pt-12">
          <Aparece>
            <div>
              <h2 className="text-2xl font-bold tracking-[-0.02em] text-tinta">
                Arrancar lleva dos minutos
              </h2>

              <ol className="mt-6 flex flex-col gap-4">
                {[
                  ['Creás tu espacio', 'El nombre con el que te conocen.'],
                  ['Cargás un grupo', 'Día, hora y precio.'],
                  ['Anotás a tus alumnos', 'Nombre y correo: con eso les llega su acceso.'],
                ].map(([titulo, bajada], i) => (
                  <li
                    key={titulo}
                    className="anim-entrar flex items-center gap-4 rounded-2xl bg-panel p-5 shadow-apoyo"
                    style={{ animationDelay: `${i * 90}ms` }}
                  >
                    <span className="plata flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-acento-suave text-base font-bold text-acento">
                      {i + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold leading-snug text-tinta">{titulo}</span>
                      <span className="block text-sm leading-snug text-tenue">{bajada}</span>
                    </span>
                  </li>
                ))}
              </ol>

              <p className="mt-5 text-[0.9375rem] leading-relaxed text-tenue">
                De ahí en más las clases y los cobros van solos. Vos tomás asistencia.
              </p>
            </div>
          </Aparece>
        </div>
      </section>

      <Onda desde="var(--color-fondo)" hasta="var(--color-acento)" alto="h-14 sm:h-20" />

      {/* ------------------------------------------------------ 4. EL CIERRE

          Repite los dos accesos: quien llegó hasta acá scrolleando no va a
          volver arriba a buscarlos. Y es la única superficie de todo el
          producto donde el acento ocupa una pantalla entera — funciona porque
          es lo último: cierra la página con color en vez de desvanecerse. */}
      <section className="bg-acento">
        <div className="mx-auto w-full max-w-2xl px-5 pb-14 pt-12 text-center">
          <Aparece>
            <div>
              <p className="text-pretty text-3xl font-bold leading-tight tracking-[-0.03em] text-sobre-acento">
                Probala con un grupo
              </p>
              <p className="mx-auto mt-3 max-w-sm text-[0.9375rem] leading-snug text-sobre-acento/80">
                No hay que migrar nada ni avisarle a nadie.
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => ir('/profe')}
                  className="min-h-11 rounded-xl bg-sobre-acento px-5 py-2.5 font-medium text-acento transition active:scale-[0.97]"
                >
                  Doy clases
                </button>
                <button
                  type="button"
                  onClick={() => ir('/alumno')}
                  className="min-h-11 rounded-xl border border-sobre-acento/40 px-5 py-2.5 font-medium text-sobre-acento transition hover:bg-sobre-acento/10 active:scale-[0.97]"
                >
                  Tomo clases
                </button>
              </div>
            </div>
          </Aparece>

          {/* El cierre lleva el logotipo y no el nombre escrito: es la última
              cosa que se ve de la página y la que tiene que quedar. */}
          <div className="mt-14 flex flex-col items-center gap-2">
            <Logotipo className="h-4 w-auto text-sobre-acento/70" />
            <p className="text-xs text-sobre-acento/60">hecho en Buenos Aires</p>
          </div>
        </div>
      </section>
    </div>
  );
}
