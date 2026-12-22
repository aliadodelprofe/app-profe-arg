// ============================================================================
// LA PUERTA — el marco de las dos pantallas de entrar
//
// La del profe y la del alumno se ven igual y dicen cosas distintas. El dibujo
// vive acá, una sola vez; cada una pone sus palabras y su formulario.
//
// ES LA CONTINUACIÓN DE LA PORTADA. Alguien toca "Doy clases" sobre el petróleo
// y tiene que caer en el mismo lugar, no en un formulario gris que podría ser
// de cualquiera. Por eso repite el color, el mosaico y la forma del tilde.
//
// LA FRANJA ES UN TILDE. En la computadora ocupa el costado, con la esquina de
// arriba redonda, la de abajo filosa y el lado recostado entre las dos; en el
// celular va arriba y termina con el mismo corte que las de la portada.
//
// Y ES SIEMPRE CLARA, igual que la portada y por lo mismo: todavía se está del
// lado de afuera. Sin esto, con el sistema en oscuro, se pasaba de la portada
// clara a una pantalla negra en un toque. Lo que la persona haya elegido no se
// toca: vuelve a valer apenas entra.
// ============================================================================
import { useLayoutEffect } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Corte, Marca } from './ui';
import { Mosaico } from './Isotipo';
import { aplicarTema, temaGuardado } from './tema';

function useClaraMientrasDure() {
  // Antes de pintar y no después: con un efecto común se vería un parpadeo.
  useLayoutEffect(() => {
    const barra = document.querySelector('meta[name="theme-color"]');
    const antes = barra?.getAttribute('content') ?? null;
    aplicarTema('claro');
    barra?.setAttribute('content', '#23627d');
    return () => {
      aplicarTema(temaGuardado());
      if (antes !== null) barra?.setAttribute('content', antes);
    };
  }, []);
}

export function Puerta({
  saludo,
  bajada,
  titulo,
  children,
}: {
  saludo: string;
  bajada: string;
  titulo: string;
  children: ReactNode;
}) {
  useClaraMientrasDure();

  return (
    <div className="min-h-screen bg-fondo lg:grid lg:grid-cols-[54%_minmax(0,1fr)]">
      <div className="relative overflow-hidden bg-acento">
        <Mosaico className="text-sobre-acento/[0.14]" />

        <div className="relative flex h-full flex-col px-5 pt-6 lg:min-h-screen lg:px-14 lg:pb-16 lg:pt-10 xl:px-20">
          {/* La marca lleva de vuelta a la portada: es donde la busca el que
              tocó la puerta equivocada. */}
          <a href="/" aria-label="Volver al inicio" className="self-start rounded-2xl">
            <Marca tam="grande" margen="ninguno" negativa />
          </a>
          <div className="mt-8 lg:mt-auto lg:max-w-[34rem] lg:pr-16">
            <p className="text-balance text-[2.75rem] font-bold leading-[0.96] tracking-[-0.05em] text-sobre-acento sm:text-6xl lg:text-7xl xl:text-[5.5rem]">
              {saludo}
            </p>
            <p className="mt-3 max-w-md text-pretty text-lg leading-snug text-sobre-acento/85 lg:mt-6 lg:text-2xl lg:leading-snug">
              {bajada}
            </p>
          </div>
        </div>

        {/* El costado del tilde. Se dibuja lo de afuera, como en `Corte`, y
            guarda la proporción para que la inclinación sea siempre la misma. */}
        <svg
          viewBox="0 0 260 900"
          aria-hidden="true"
          className="pointer-events-none absolute -right-px top-0 hidden h-full w-auto overflow-visible lg:block"
        >
          <path d="M-20,-3 L-20,0 C90,-4 146,30 162,150 L260,903 L264,903 L264,-3 Z" fill="var(--color-fondo)" />
        </svg>
        <div className="relative lg:hidden">
          <Corte forma="termina" desde="transparent" hasta="var(--color-fondo)" />
        </div>
      </div>

      {/* Se monta dos píxeles sobre la franja, de cualquiera de los dos lados: por
          redondeo asomaba una rayita de petróleo en la unión. */}
      <main className="relative -mt-0.5 flex items-center bg-fondo px-5 pb-12 pt-6 lg:-ml-0.5 lg:mt-0 lg:px-10 lg:py-12">
        <div className="mx-auto w-full max-w-sm">
          <h1 className="mb-6 text-3xl font-bold tracking-[-0.035em] text-tinta lg:text-4xl">
            {titulo}
          </h1>
          {children}
        </div>
      </main>
    </div>
  );
}

// Sin el logo de Google a propósito: es una marca ajena y no la vamos a dibujar
// nosotros.
export function BotonGoogle({
  trabajando,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { trabajando: boolean }) {
  return (
    <button
      type="button"
      {...props}
      disabled={trabajando}
      className="flex min-h-13 w-full items-center justify-center rounded-xl border border-linea bg-panel text-lg font-semibold text-tinta shadow-apoyo transition hover:border-acento/40 hover:shadow-flota active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45"
    >
      {trabajando ? 'Un segundo…' : 'Entrar con Google'}
    </button>
  );
}

export function OConTuCorreo() {
  return (
    <div className="my-6 flex items-center gap-3">
      <div className="h-px flex-1 bg-linea" />
      <span className="text-sm text-tenue">o con tu correo</span>
      <div className="h-px flex-1 bg-linea" />
    </div>
  );
}

// Cambiar entre entrar y crear la cuenta. Era un renglón gris subrayado, y para
// un alumno que llega por primera vez es LO que tiene que tocar.
export function PrimeraVez({ creando, alCambiar }: { creando: boolean; alCambiar: () => void }) {
  return (
    <p className="mt-6 text-tenue">
      {creando ? '¿Ya tenés cuenta?' : '¿Es tu primera vez?'}{' '}
      <button
        type="button"
        onClick={alCambiar}
        className="font-semibold text-acento underline decoration-acento/35 underline-offset-4 transition hover:decoration-acento"
      >
        {creando ? 'Entrar' : 'Crear mi cuenta'}
      </button>
    </p>
  );
}
