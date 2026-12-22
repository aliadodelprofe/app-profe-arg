// ============================================================================
// EL RECORRIDO — lo que hace la app, con la pantalla que lo hace
//
// La lista de funciones y el carrusel son LA MISMA COSA. Separados —una lista
// de puntos por un lado y unas capturas pasando por el otro— el que mira tiene
// que adivinar cuál pantalla corresponde a cuál frase. Acá cada punto tiene la
// suya: tocás el texto y pasa la pantalla, pasa la pantalla y se marca el
// texto.
//
// En el celular no entran los dos lado a lado, así que cada pantalla lleva su
// texto abajo y se pasan con el dedo, que es el gesto que ya sabe todo el
// mundo. Es scroll del navegador con enganche, no un arrastre programado.
//
// SE MUEVE SOLO HASTA QUE ALGUIEN LO TOCA. Pasar solo sirve para avisar que
// hay más de una; seguir pasando mientras alguien está leyendo es sacarle la
// hoja de la mano. Cualquier interacción lo frena y no vuelve a arrancar. Hay
// botón de pausa, no corre fuera de pantalla, y para quien pidió menos
// movimiento en su sistema directamente no arranca.
// ============================================================================
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

export type Punto = { titulo: string; texto: string; pantalla: ReactNode };

const CADA = 5000;

const menosMovimiento = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

const claseFlecha =
  'flex h-11 w-11 items-center justify-center rounded-full text-acento '
  + 'transition hover:bg-acento hover:text-sobre-acento active:scale-95';

export function Recorrido({
  nombre,
  puntos,
  espejado = false,
  sobreCeleste = false,
}: {
  nombre: string;
  puntos: Punto[];
  espejado?: boolean;
  // En la franja celeste lo activo va en blanco: del mismo celeste no se vería.
  sobreCeleste?: boolean;
}) {
  const activoFondo = sobreCeleste ? 'bg-panel' : 'bg-acento-suave';
  const caja = useRef<HTMLDivElement>(null);
  const pista = useRef<HTMLDivElement>(null);
  // Adónde va un movimiento pedido desde un botón. Mientras dura, las
  // pantallas que pasan por el medio no marcan su texto: ir de la primera a la
  // quinta encendía las cinco al pasar.
  const destino = useRef<number | null>(null);
  const [activo, setActivo] = useState(0);
  const [andando, setAndando] = useState(() => !menosMovimiento());
  const [aLaVista, setALaVista] = useState(false);

  const irA = useCallback((i: number) => {
    const p = pista.current;
    if (!p) return;
    destino.current = i;
    setActivo(i);
    p.scrollTo({
      left: i * p.clientWidth,
      behavior: menosMovimiento() ? 'auto' : 'smooth',
    });
  }, []);

  function elegir(i: number) {
    setAndando(false);
    irA((i + puntos.length) % puntos.length);
  }

  function alScrollear() {
    const p = pista.current;
    if (!p || p.clientWidth === 0) return;
    const i = Math.round(p.scrollLeft / p.clientWidth);
    if (destino.current !== null) {
      if (Math.abs(p.scrollLeft - destino.current * p.clientWidth) < 2) destino.current = null;
      return;
    }
    setActivo(i);
  }

  useEffect(() => {
    const el = caja.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(([e]) => setALaVista(e.isIntersecting), {
      threshold: 0.35,
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!andando || !aLaVista) return;
    const t = setTimeout(() => irA((activo + 1) % puntos.length), CADA);
    return () => clearTimeout(t);
  }, [andando, aLaVista, activo, irA, puntos.length]);

  // Al girar el teléfono cambia el ancho y la pista quedaría entre dos.
  useEffect(() => {
    const alCambiar = () => {
      const p = pista.current;
      if (p) p.scrollTo({ left: activo * p.clientWidth, behavior: 'auto' });
    };
    window.addEventListener('resize', alCambiar);
    return () => window.removeEventListener('resize', alCambiar);
  }, [activo]);

  return (
    <div
      ref={caja}
      role="group"
      aria-label={nombre}
      className={
        'grid items-center gap-x-16 '
        + (espejado
          ? 'lg:grid-cols-[24rem_minmax(0,1fr)]'
          : 'lg:grid-cols-[minmax(0,1fr)_24rem]')
      }
    >
      <ul className={'hidden flex-col gap-1.5 lg:flex ' + (espejado ? 'lg:order-2' : '')}>
        {puntos.map((p, i) => (
          <li key={p.titulo}>
            <button
              type="button"
              onClick={() => elegir(i)}
              aria-current={i === activo ? 'true' : undefined}
              className={
                'w-full rounded-2xl px-6 py-4 text-left transition duration-200 '
                + (i === activo ? activoFondo : sobreCeleste ? 'hover:bg-panel/50' : 'hover:bg-linea/40')
              }
            >
              <span
                className={
                  'block text-xl font-bold leading-snug tracking-[-0.02em] '
                  + (i === activo ? 'text-acento' : 'text-tinta')
                }
              >
                {p.titulo}
              </span>
              <span className="mt-1 block leading-snug text-tenue">{p.texto}</span>
            </button>
          </li>
        ))}
      </ul>

      <div className="mx-auto w-full min-w-0 max-w-[24rem]">
        <div
          ref={pista}
          onScroll={alScrollear}
          onPointerDown={() => { destino.current = null; setAndando(false); }}
          onWheel={(e) => {
            if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
              destino.current = null;
              setAndando(false);
            }
          }}
          className="flex snap-x snap-mandatory max-sm:-mx-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {puntos.map((p) => (
            // El aire a los costados es para la sombra: la pista recorta todo
            // lo que se sale, y una sombra cortada al ras se ve como un error.
            <div key={p.titulo} className="w-full shrink-0 snap-center px-5 pb-10 pt-3">
              {p.pantalla}
              <div className="mt-7 lg:hidden">
                <p className="text-xl font-bold leading-snug tracking-[-0.02em] text-tinta">
                  {p.titulo}
                </p>
                <p className="mt-1 leading-snug text-tenue">{p.texto}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-center gap-4">
          <button type="button" onClick={() => elegir(activo - 1)} aria-label="Pantalla anterior" className={claseFlecha + ' ' + activoFondo}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true" className="h-5 w-5">
              <path d="M15 6l-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <span className="flex items-center gap-1.5" aria-hidden="true">
            {puntos.map((p, i) => (
              <span
                key={p.titulo}
                className={
                  'h-2 rounded-full transition-all duration-300 '
                  + (i === activo ? 'w-6 bg-acento' : sobreCeleste ? 'w-2 bg-acento/25' : 'w-2 bg-linea')
                }
              />
            ))}
          </span>
          <button type="button" onClick={() => elegir(activo + 1)} aria-label="Pantalla siguiente" className={claseFlecha + ' ' + activoFondo}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true" className="h-5 w-5">
              <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setAndando((v) => !v)}
            aria-label={andando ? 'Pausar' : 'Pasar solo'}
            className={claseFlecha + ' ' + activoFondo}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-4 w-4">
              {andando
                ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
                : <path d="M8 5.5v13l11-6.5z" />}
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
