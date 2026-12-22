// ============================================================================
// LA PUERTA DE ENTRADA
//
// Lo que ve alguien que llega sin saber qué es esto.
//
// LE HABLA A DOS PERSONAS, Y NO SON LA MISMA.
//
// Por cada profe hay veinte alumnos, y el alumno llega acá por un enlace que
// le mandaron, sin saber qué es. Si la página le habla a otro, se va. Así que
// después del encabezado hay una sección entera para cada uno, con el mismo
// formato: qué puede hacer, y la pantalla donde lo hace.
//
// Antes eran dos tarjetas gemelas de cuatro renglones, y más abajo dos
// pantallas sueltas. Cada persona tenía que juntar lo suyo de dos lugares.
//
// CADA PUNTO ES CORTO. Nadie lee una landing: la barre con la vista. Un título
// que se entiende solo y, para el que se detiene, una o dos frases.
//
// NADA QUE LA APP NO HAGA HOY. Ni "crecé tu academia", ni "la plataforma
// líder", ni funciones que están en la lista de pendientes. El día que un
// punto deje de ser cierto, esta pantalla miente. Lo mismo vale para las
// pantallas que se muestran: ver Pantallas.tsx.
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Boton, Marca, Onda } from '../comun/ui';
import { Isotipo } from '../comun/Isotipo';
import { Logotipo } from '../comun/Logotipo';
import { Recorrido } from './Recorrido';
import type { Punto } from './Recorrido';
import {
  PantallaAsistencia, PantallaCobros, PantallaConfirmar, PantallaCuenta,
  PantallaGrupos, PantallaHoy, PantallaProgreso, PantallaProxima,
  PantallaResumen, PantallaTransferir, PantallaVimos,
} from './Pantallas';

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

// ----------------------------------------------------------------------------
// LO QUE HACE CADA UNO
//
// El título dice lo que la persona gana y no cómo se llama la función: "Cómo
// viene el mes" le habla a alguien, "panel de métricas" no le habla a nadie.
// ----------------------------------------------------------------------------
const PROFE: Punto[] = [
  {
    titulo: 'Tu día, apenas abrís',
    texto: 'La clase de hoy, quién te avisó que pagó y quién te debe.',
    pantalla: <PantallaHoy />,
  },
  {
    titulo: 'Las clases se crean solas',
    texto: 'Cargás el grupo una vez, con su día, su hora y su precio. Las fechas y los cobros aparecen sin que hagas nada.',
    pantalla: <PantallaGrupos />,
  },
  {
    titulo: 'La lista, en el momento',
    texto: 'Marcás quién vino y anotás qué dieron. Tus alumnos lo leen después.',
    pantalla: <PantallaAsistencia />,
  },
  {
    titulo: 'Quién te debe y desde cuándo',
    texto: 'Tocás a un alumno y ves de qué clases viene la deuda.',
    pantalla: <PantallaCobros />,
  },
  {
    titulo: 'Confirmás de un toque',
    texto: 'El alumno avisa que transfirió y manda el comprobante. Vos lo das por bueno y su cuenta se actualiza.',
    pantalla: <PantallaConfirmar />,
  },
  {
    titulo: 'Cómo viene el mes',
    texto: 'Cuánto entró, cuánto falta cobrar, cuántas clases diste y si estás sumando alumnos.',
    pantalla: <PantallaResumen />,
  },
];

const ALUMNO: Punto[] = [
  {
    titulo: 'Tu próxima clase, a mano',
    texto: 'Qué día, a qué hora y dónde. Sin buscarlo en el chat.',
    pantalla: <PantallaProxima />,
  },
  {
    titulo: 'Qué vieron la última vez',
    texto: 'Lo que tu profe anotó de cada clase, para repasar cuando quieras.',
    pantalla: <PantallaVimos />,
  },
  {
    titulo: 'Cuánto debés, sin preguntar',
    texto: 'Lo vencido por un lado, lo que todavía no venció por otro, y si tu pago ya se está revisando.',
    pantalla: <PantallaCuenta />,
  },
  {
    titulo: 'Avisás que pagaste',
    texto: 'El alias de tu profe está ahí para copiar. Transferís, avisás y listo.',
    pantalla: <PantallaTransferir />,
  },
  {
    titulo: 'Todo lo que llevás hecho',
    texto: 'Cuántas clases tomaste, de qué y con qué regularidad.',
    pantalla: <PantallaProgreso />,
  },
];

function Seccion({
  id,
  para,
  titulo,
  bajada,
  puntos,
  accion,
  adonde,
  espejado,
}: {
  id: string;
  para: string;
  titulo: string;
  bajada: string;
  puntos: Punto[];
  accion: string;
  adonde: string;
  espejado?: boolean;
}) {
  return (
    <div id={id} className="mx-auto w-full max-w-6xl scroll-mt-4 px-5 pb-20 pt-10 sm:pb-28">
      <Aparece>
        <div className="mb-10 max-w-3xl lg:mb-14">
          <p className="text-base font-bold text-acento">{para}</p>
          <h2 className="mt-2 text-balance text-[2.75rem] font-bold leading-[1] tracking-[-0.04em] text-tinta sm:text-6xl">
            {titulo}
          </h2>
          <p className="mt-5 max-w-xl text-pretty text-lg leading-snug text-tenue sm:text-xl">
            {bajada}
          </p>
        </div>
      </Aparece>
      <Aparece>
        <Recorrido nombre={para} puntos={puntos} espejado={espejado} />
      </Aparece>
      <div className="mt-12 flex justify-center lg:mt-14">
        <Boton onClick={() => ir(adonde)}>{accion}</Boton>
      </div>
    </div>
  );
}

// Los dos accesos sobre petróleo. Van iguales arriba y al final: quien llegó
// abajo no va a volver a subir a buscarlos.
function Accesos({ centrados = false }: { centrados?: boolean }) {
  const base =
    'min-h-14 rounded-2xl px-7 text-lg font-semibold transition active:scale-[0.97] ';
  return (
    <div className={'flex flex-wrap gap-3 ' + (centrados ? 'justify-center' : '')}>
      <button
        type="button"
        onClick={() => ir('/profe')}
        className={base + 'bg-sobre-acento text-acento shadow-flota hover:brightness-105'}
      >
        Doy clases
      </button>
      <button
        type="button"
        onClick={() => ir('/alumno')}
        className={base + 'border-2 border-sobre-acento/50 text-sobre-acento hover:bg-sobre-acento/10'}
      >
        Tomo clases
      </button>
    </div>
  );
}

export default function Inicio() {
  return (
    // ----------------------------------------------------------------------
    // PETRÓLEO ARRIBA Y PETRÓLEO ABAJO
    //
    // La página abre y cierra con el color de la marca ocupando todo el ancho,
    // y en el medio alterna papel y blanco. El encabezado era papel sobre
    // papel, con unas manchas difuminadas: quedaba tan callado que parecía que
    // la página todavía no había cargado.
    //
    // La onda marca que empieza otra cosa, así que va justo donde cambia el
    // color y en ningún otro lado.
    // ----------------------------------------------------------------------
    <div className="min-h-screen overflow-x-clip bg-fondo">

      {/* ---------------------------------------------- 1. EL ENCABEZADO */}
      <section className="relative overflow-hidden bg-acento">
        {/* La á, enorme y apenas más clara que el fondo. Es el dibujo de
            Astrid sin tocar, usado como textura. */}
        <Isotipo className="pointer-events-none absolute -right-[22rem] -top-[14rem] h-[64rem] w-[64rem] text-sobre-acento/[0.06] sm:-right-[12rem]" />

        <div className="relative mx-auto w-full max-w-6xl px-5 pt-7">
          <div className="flex items-center justify-between gap-4">
            <Marca tam="grande" margen="ninguno" negativa />
            <nav className="hidden gap-1 text-base font-medium text-sobre-acento sm:flex">
              <a href="#profes" className="rounded-xl px-4 py-2.5 transition hover:bg-sobre-acento/10">
                Para profes
              </a>
              <a href="#alumnos" className="rounded-xl px-4 py-2.5 transition hover:bg-sobre-acento/10">
                Para alumnos
              </a>
            </nav>
          </div>

          <div className="grid gap-x-10 pt-14 sm:pt-20 lg:min-h-[40rem] lg:grid-cols-[minmax(0,1fr)_30rem] lg:pt-10">
            <div className="lg:pb-36 lg:pt-8">
              <Aparece>
                <h1 className="text-[clamp(3.5rem,14.5vw,6rem)] font-bold leading-[0.93] tracking-[-0.055em] text-sobre-acento lg:text-[5.25rem] xl:text-[6.25rem]">
                  Tus clases en&nbsp;orden.
                  <br />
                  Tu plata también.
                </h1>
              </Aparece>
              <Aparece demora={140}>
                <p className="mt-7 max-w-lg text-pretty text-xl leading-snug text-sobre-acento/85 sm:text-2xl">
                  La app para profes independientes. Las clases y los cobros se
                  arman solos, y tus alumnos ven la misma cuenta que vos.
                </p>
              </Aparece>
              <Aparece demora={260}>
                <div className="mt-9">
                  <Accesos />
                </div>
              </Aparece>
              <Aparece demora={360}>
                <p className="mt-8 text-sobre-acento/75">
                  Yoga, guitarra, karate, canto, cerámica, inglés. Lo que sea que enseñes.
                </p>
              </Aparece>
            </div>

            {/* Las dos apps, la del profe adelante. Se cortan contra el final
                de la franja a propósito: dicen que la página sigue. */}
            <Aparece demora={280}>
              <div className="relative mx-auto mt-14 h-[27rem] w-full max-w-[30rem] sm:h-[31rem] lg:mt-0 lg:h-[40rem]">
                <div className="absolute right-0 top-16 w-[17.5rem] origin-top rotate-[5deg] max-sm:-right-10 sm:w-[19rem]">
                  <PantallaProxima />
                </div>
                <div className="absolute left-0 top-3 w-[17.5rem] origin-top -rotate-[4deg] max-sm:-left-3 sm:w-[19rem]">
                  <PantallaResumen />
                </div>
              </div>
            </Aparece>
          </div>
        </div>
        <div className="absolute inset-x-0 -bottom-px">
          <Onda desde="transparent" hasta="var(--color-fondo)" alto="h-12 sm:h-20" />
        </div>
      </section>

      {/* ------------------------------------------------------ 2. PROFES */}
      <section className="bg-fondo">
        <Seccion
          id="profes"
          para="Para profes"
          titulo="Dá clases. Del resto se ocupa la app."
          bajada="Dejás de llevar la cuenta en una planilla, en el chat y en la cabeza."
          puntos={PROFE}
          accion="Entrar como profe"
          adonde="/profe"
        />
      </section>

      <Onda desde="var(--color-fondo)" hasta="var(--color-panel)" alto="h-14 sm:h-20" />

      {/* ----------------------------------------------------- 3. ALUMNOS

          Mismo formato y mismo tamaño que la de profes. Que una fuera más
          grande diría que el otro es el invitado. Va espejada para que se note
          que empezó otra cosa. */}
      <section className="bg-panel">
        <Seccion
          id="alumnos"
          para="Para alumnos"
          titulo="Enterate de todo sin preguntar."
          bajada="Tu profe te anota y entrás con tu correo. No tenés que cargar nada."
          puntos={ALUMNO}
          accion="Entrar como alumno"
          adonde="/alumno"
          espejado
        />
      </section>

      <Onda desde="var(--color-panel)" hasta="var(--color-fondo)" espejada alto="h-14 sm:h-20" />

      {/* -------------------------------------------------- 4. CÓMO ARRANCA

          La objeción real no es si sirve: es cuánto trabajo es ponerla en
          marcha, porque esta persona ya migró datos a algo una vez y le llevó
          un fin de semana. Tres pasos, y ninguno dice "importá". */}
      <section className="bg-fondo">
        {/* Más angosta que las de arriba, a propósito: esto es una
            lista vertical de tres renglones cortos, y estirada a lo ancho de
            la pantalla queda un número a la izquierda, cuatro palabras y
            medio metro de vacío. */}
        <div className="mx-auto w-full max-w-2xl px-5 pb-24 pt-12">
          <Aparece>
            <div>
              <h2 className="text-balance text-4xl font-bold leading-[1.05] tracking-[-0.035em] text-tinta sm:text-5xl">
                Arrancar lleva dos minutos
              </h2>

              <ol className="mt-8 flex flex-col gap-4">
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

      {/* ------------------------------------------------------ 5. EL CIERRE */}
      <section className="bg-acento">
        <div className="mx-auto w-full max-w-3xl px-5 pb-14 pt-12 text-center">
          <Aparece>
            <h2 className="text-balance text-5xl font-bold leading-[1] tracking-[-0.045em] text-sobre-acento sm:text-7xl">
              Probala con un grupo.
            </h2>
            <p className="mx-auto mt-5 max-w-md text-lg leading-snug text-sobre-acento/85">
              No hay que migrar nada ni avisarle a nadie.
            </p>
            <div className="mt-9">
              <Accesos centrados />
            </div>
          </Aparece>

          {/* El logotipo y no el nombre escrito: es lo último que se ve. */}
          <div className="mt-20 flex flex-col items-center gap-2.5">
            <Logotipo className="h-6 w-auto text-sobre-acento" />
            <p className="text-sm text-sobre-acento/75">hecho en Buenos Aires</p>
          </div>
        </div>
      </section>
    </div>
  );
}
