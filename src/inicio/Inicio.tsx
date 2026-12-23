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
import { Boton, Corte, Marca } from '../comun/ui';
import { Mosaico, Tilde } from '../comun/Isotipo';
import { Logotipo } from '../comun/Logotipo';
import { Recorrido } from './Recorrido';
import type { Punto } from './Recorrido';
import {
  PantallaAsistencia, PantallaCobros, PantallaConfirmar, PantallaCuenta, PantallaElegir,
  PantallaMePago,
  PantallaGrupos, PantallaHoy, PantallaProgreso, PantallaProxima,
  PantallaResumen, PantallaTransferir, PantallaVimos, TarjetaDeHoy, TarjetaParaConfirmar,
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
    texto: 'La clase de hoy, con la asistencia a un toque, y quién te debe.',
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
    titulo: 'Te pagó en la mano: lo anotás',
    texto: 'En efectivo, o alguien que no usa la app. Su deuda baja igual.',
    pantalla: <PantallaMePago />,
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
    titulo: 'Elegís cómo pagar',
    texto: 'Si tu profe tiene más de una forma, la elegís vos, con los precios a la vista.',
    pantalla: <PantallaElegir />,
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

// ----------------------------------------------------------------------------
// LAS FOTOS
//
// Una por parte: la profe arriba, un profe y una alumna en las suyas. Van enteras y con
// las esquinas de las tarjetas de la app. Se probó recortarlas con la forma del tilde y
// se veía la forma antes que la persona.
//
// SON MODELOS DE PEXELS, no gente que usa la app. Por eso no llevan nombre ni ninguna
// frase al lado: sería un testimonio inventado. De dónde salió cada una está en
// docs/ESTADO.md. Cuando haya propias se reemplaza el archivo y listo.
//
// Están en `public/` y no se enlazan de afuera: la política de seguridad del sitio
// publicado sólo deja mostrar imágenes de acá.
// ----------------------------------------------------------------------------
type Foto = { archivo: string; alt: string };

const FOTO_ARRIBA: Foto = { archivo: '/fotos/profe-ceramica.webp', alt: 'Una profesora de cerámica en su taller' };
const FOTO_PROFES: Foto = { archivo: '/fotos/profe-karate.webp', alt: 'Un profesor de karate, sonriendo, en plena clase' };
const FOTO_ALUMNOS: Foto = { archivo: '/fotos/alumna-yoga.webp', alt: 'Una alumna lista para su clase de yoga' };

function Seccion({
  id,
  para,
  titulo,
  bajada,
  foto,
  puntos,
  accion,
  adonde,
  espejado,
}: {
  id: string;
  para: string;
  titulo: string;
  bajada: string;
  foto: Foto;
  puntos: Punto[];
  accion: string;
  adonde: string;
  espejado?: boolean;
}) {
  return (
    <div id={id} className="mx-auto w-full max-w-6xl scroll-mt-4 px-5 pb-20 pt-10 sm:pb-28">
      <Aparece>
        <div className="mb-10 grid items-center gap-8 lg:mb-16 lg:grid-cols-[minmax(0,1fr)_28rem] lg:gap-12 xl:grid-cols-[minmax(0,1fr)_32.5rem]">
          <div>
            <p className="text-lg font-bold text-acento">{para}</p>
            <h2 className="mt-2 text-balance text-[2.75rem] font-bold leading-[1] tracking-[-0.04em] text-tinta sm:text-6xl lg:text-[3.25rem] xl:text-6xl">
              {titulo}
            </h2>
            <p className="mt-5 max-w-xl text-pretty text-lg leading-snug text-tenue sm:text-xl">
              {bajada}
            </p>
          </div>
          <img
            src={foto.archivo} alt={foto.alt} width={1040} height={680}
            loading="lazy" decoding="async"
            className="aspect-[1040/680] w-full rounded-[1.75rem] bg-linea object-cover"
          />
        </div>
      </Aparece>
      <Aparece>
        <Recorrido nombre={para} puntos={puntos} espejado={espejado} sobreCeleste={espejado} />
      </Aparece>
      <div className="mt-12 flex justify-center lg:mt-14">
        <Boton onClick={() => ir(adonde)}>{accion}</Boton>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------
// CÓMO ARRANCA CADA UNO
//
// La app NO le manda ningún correo al alumno: la invitación lo espera adentro,
// atada al correo con el que lo anotaron. Por eso el paso 3 del profe dice que
// el enlace lo pasa él. Antes decía "con eso les llega su acceso", y un profe
// que lo creyera se quedaba esperando que sus alumnos aparecieran solos.
// ----------------------------------------------------------------------------
type Paso = { titulo: string; texto: string };

const ARRANCA_PROFE: Paso[] = [
  { titulo: 'Creás tu escuela', texto: 'Con el nombre con el que te conocen.' },
  { titulo: 'Cargás un grupo', texto: 'Día, hora y precio. Las fechas se arman solas.' },
  { titulo: 'Anotás a tus alumnos', texto: 'Con su correo alcanza. Les pasás tadan.app y entran con ese mismo.' },
];

const ARRANCA_ALUMNO: Paso[] = [
  { titulo: 'Tu profe te anota', texto: 'Le pasás tu correo y se ocupa del resto.' },
  { titulo: 'Entrás con ese correo', texto: 'Desde esta página, con Google o con una contraseña.' },
  { titulo: 'Aceptás la invitación', texto: 'Ves en qué grupo estás y cuánto sale, y elegís cómo pagar.' },
];

// Los números van unidos por una línea porque esto sí es una secuencia: no se
// puede anotar a nadie sin grupo, ni aceptar una invitación sin haber entrado.
function Arranque({
  para,
  pasos,
  children,
}: {
  para: string;
  pasos: Paso[];
  children: ReactNode;
}) {
  return (
    <div className="flex h-full flex-col rounded-[2.25rem] bg-panel px-6 pb-7 pt-8 shadow-flota sm:px-10 sm:pb-9 sm:pt-10">
      <h3 className="text-3xl font-bold tracking-[-0.035em] text-acento sm:text-4xl">{para}</h3>
      <ol className="mt-8 flex-1">
        {pasos.map((p, i) => (
          <li key={p.titulo} className="relative flex gap-5 pb-9 last:pb-8">
            {i < pasos.length - 1 && (
              <span aria-hidden="true" className="absolute bottom-0 left-6 top-12 w-0.5 -translate-x-1/2 bg-acento/20" />
            )}
            <span className="relative flex h-12 w-12 shrink-0 items-center justify-center">
              <Tilde className="absolute inset-0 h-full w-full text-acento" />
              <span className="plata relative text-xl font-bold text-sobre-acento">{i + 1}</span>
            </span>
            <div className="min-w-0 pt-2">
              <p className="text-xl font-bold leading-snug tracking-[-0.02em] text-tinta sm:text-2xl">
                {p.titulo}
              </p>
              <p className="mt-1 text-pretty leading-snug text-tenue sm:text-lg sm:leading-snug">
                {p.texto}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <p className="border-t border-linea pt-6 text-pretty text-lg font-medium leading-snug text-tinta">
        {children}
      </p>
    </div>
  );
}

// Los dos accesos. Van arriba y al final: quien llegó abajo no va a volver a subir
// a buscarlos. Arriba sobre petróleo; en el cierre, que es claro, con los colores
// dados vuelta para que el principal siga siendo el que más pesa.
function Accesos({ alCierre = false }: { alCierre?: boolean }) {
  const base =
    'min-h-14 rounded-2xl px-7 text-lg font-semibold transition active:scale-[0.97] ';
  return (
    <div className={'flex flex-wrap gap-3 ' + (alCierre ? 'justify-center' : '')}>
      <button
        type="button"
        onClick={() => ir('/profe')}
        className={
          base + 'shadow-flota '
          + (alCierre
            ? 'bg-acento text-sobre-acento hover:brightness-[1.07]'
            : 'bg-sobre-acento text-acento hover:brightness-105')
        }
      >
        Doy clases
      </button>
      <button
        type="button"
        onClick={() => ir('/alumno')}
        className={
          base + 'border-2 '
          + (alCierre
            ? 'border-acento/30 bg-fondo text-acento hover:border-acento'
            : 'border-sobre-acento/60 bg-acento text-sobre-acento hover:border-sobre-acento')
        }
      >
        Tomo clases
      </button>
    </div>
  );
}

export default function Inicio() {
  return (
    // ----------------------------------------------------------------------
    // PETRÓLEO ARRIBA, Y EN NINGÚN OTRO LADO
    //
    // La página abre con el color de la marca ocupando todo el ancho, después
    // alterna blanco y celeste, y cierra en arena. El encabezado era papel sobre
    // papel, con unas manchas difuminadas: quedaba tan callado que parecía que
    // la página todavía no había cargado.
    //
    // El cierre también fue petróleo, y le competía: dos franjas iguales de
    // fuertes no dicen cuál es la importante. Arena y no celeste, que es el color
    // de la parte de los alumnos.
    //
    // Cada franja está cortada con la forma del tilde de la á (ver `Corte`). Va
    // justo donde cambia el color y en ningún otro lado: marca que empieza otra
    // cosa.
    // ----------------------------------------------------------------------
    <div className="min-h-screen overflow-x-clip bg-fondo">

      {/* ---------------------------------------------- 1. EL ENCABEZADO */}
      <section className="relative overflow-hidden bg-acento">
        <Mosaico enCinta className="text-sobre-acento/[0.14]" />

        <div className="relative mx-auto w-full max-w-6xl px-5 pb-[calc(10.42vw+3rem)] pt-7 lg:pb-[8vw]">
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
            <div className="lg:pb-8 lg:pt-8">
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
                <p className="mt-8 text-sobre-acento/90">
                  Yoga, guitarra, karate, canto, cerámica, inglés. Lo que sea que enseñes.
                </p>
              </Aparece>
            </div>

            {/* La persona, y encima lo que la app le resuelve. Las tarjetas se corren hacia
                la izquierda para no taparle la cara; donde no hay lugar para correrlas
                queda una sola, abajo. */}
            <Aparece demora={280}>
              <div className="relative mx-auto mt-14 w-full max-w-[28rem] lg:mr-0 lg:mt-0 lg:h-[38rem]">
                <img
                  src={FOTO_ARRIBA.archivo} alt={FOTO_ARRIBA.alt} width={900} height={1216}
                  fetchPriority="high" decoding="async"
                  className="h-[25rem] w-full rounded-[2rem] bg-sobre-acento/15 object-cover object-[40%_15%] sm:h-[30rem] lg:h-full"
                />
                <div className="absolute -left-32 top-24 hidden w-64 xl:block">
                  <TarjetaDeHoy />
                </div>
                {/* En el celular, más chica entera, con la letra y todo: del ancho de la foto
                    se llevaba media profe. */}
                <div className="relative mx-auto -mt-24 w-[19.5rem] max-sm:[zoom:0.76] sm:w-80 lg:absolute lg:-left-10 lg:bottom-9 lg:mx-0 lg:mt-0 xl:-left-32">
                  <TarjetaParaConfirmar />
                </div>
              </div>
            </Aparece>
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0">
          <Corte forma="termina" desde="transparent" hasta="var(--color-fondo)" />
        </div>
      </section>

      {/* ------------------------------------------------------ 2. PROFES */}
      {/* Se monta dos píxeles sobre el encabezado: por redondeo asomaba una rayita
          de petróleo justo debajo del corte. */}
      <section className="relative -mt-0.5 bg-fondo">
        <Seccion
          id="profes"
          para="Para profes"
          titulo="Dá clases. Del resto se ocupa la app."
          bajada="Dejás de llevar la cuenta en una planilla, en el chat y en la cabeza."
          foto={FOTO_PROFES}
          puntos={PROFE}
          accion="Entrar como profe"
          adonde="/profe"
        />
      </section>

      <Corte forma="empieza" desde="var(--color-fondo)" hasta="var(--color-acento-suave)" />

      {/* ----------------------------------------------------- 3. ALUMNOS

          Mismo formato y mismo tamaño que la de profes. Que una fuera más
          grande diría que el otro es el invitado. Va espejada para que se note
          que empezó otra cosa. */}
      <section className="bg-acento-suave">
        <Seccion
          id="alumnos"
          para="Para alumnos"
          titulo="Enterate de todo sin preguntar."
          bajada="Tu profe te anota y entrás con tu correo. No tenés que cargar nada."
          foto={FOTO_ALUMNOS}
          puntos={ALUMNO}
          accion="Entrar como alumno"
          adonde="/alumno"
          espejado
        />
      </section>

      <Corte forma="termina" desde="var(--color-acento-suave)" hasta="var(--color-fondo)" />

      {/* -------------------------------------------------- 4. CÓMO ARRANCA

          La objeción real no es si sirve: es cuánto trabajo es ponerla en
          marcha, porque esta persona ya migró datos a algo una vez y le llevó
          un fin de semana. Tres pasos, y ninguno dice "importá".

          Son dos caminos y van lado a lado, del mismo tamaño. Antes estaba
          sólo el del profe, y el alumno —que llega por un enlace y no sabe si
          tiene que registrarse, pagar o esperar algo— se quedaba sin la única
          respuesta que vino a buscar. */}
      <section className="bg-fondo">
        <div className="mx-auto w-full max-w-6xl px-5 pb-24 pt-12 sm:pb-32">
          <Aparece>
            <div className="mb-10 max-w-3xl lg:mb-14">
              <h2 className="text-balance text-[2.75rem] font-bold leading-[1] tracking-[-0.04em] text-tinta sm:text-6xl">
                Arrancar lleva dos&nbsp;minutos.
              </h2>
              <p className="mt-5 max-w-xl text-pretty text-lg leading-snug text-tenue sm:text-xl">
                Des clases o las tomes, son tres pasos.
              </p>
            </div>
          </Aparece>
          <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
            <Aparece>
              <Arranque para="Si das clases" pasos={ARRANCA_PROFE}>
                Las clases y los cobros van solos. Vos tomás asistencia.
              </Arranque>
            </Aparece>
            <Aparece demora={120}>
              <Arranque para="Si tomás clases" pasos={ARRANCA_ALUMNO}>
                Tus clases y tu cuenta, siempre al día en el mismo lugar.
              </Arranque>
            </Aparece>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------ 5. EL CIERRE */}
      <section className="relative overflow-hidden bg-linea">
        {/* El mismo mosaico, quieto: letras claras sobre el color, como arriba. */}
        <Mosaico className="text-fondo/70" />
        <div className="relative">
          <Corte forma="empieza" desde="var(--color-fondo)" hasta="transparent" />
        </div>
        <div className="relative mx-auto w-full max-w-3xl px-5 pb-14 pt-12 text-center">
          <Aparece>
            <h2 className="text-balance text-5xl font-bold leading-[1] tracking-[-0.045em] text-tinta sm:text-6xl">
              Probala con un grupo.
            </h2>
            <p className="mx-auto mt-5 max-w-md text-lg leading-snug text-tinta/80">
              No hay que migrar nada, y tus alumnos se suman cuando vos quieras.
            </p>
            <div className="mt-9">
              <Accesos alCierre />
            </div>
          </Aparece>

          {/* El logotipo y no el nombre escrito: es lo último que se ve. */}
          <div className="mt-20 flex flex-col items-center gap-2.5">
            <Logotipo className="h-6 w-auto text-acento" />
            <p className="text-sm text-tinta/80">hecho en Buenos Aires</p>
          </div>
        </div>
      </section>
    </div>
  );
}
