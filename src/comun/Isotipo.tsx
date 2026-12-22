// ============================================================================
// EL ISOTIPO
//
// La á de Tadán, dibujada por Astrid (diciembre 2026). Es un pedazo literal
// del logotipo: la misma letra, con la tilde que se escapa de la primera a y
// aparece en esta.
//
// EL TRAZADO ES SUYO Y NO SE RETOCA. Si hay que cambiar el dibujo se pide otro
// archivo y se reemplaza esta constante entera. Editar los números a mano
// deforma una letra que está dibujada, no generada.
//
// EL COLOR LO PONE QUIEN LO USA, con `currentColor`. El archivo original trae
// el petróleo adentro; acá no, a propósito. Así el isotipo es siempre
// exactamente el token de la app —el mismo azul que los botones— y se da
// vuelta solo en modo oscuro, sin mantener dos archivos.
//
// EL RECORTE deja la letra ocupando el sesenta por ciento del alto del cuadro,
// centrada. Es el mismo encuadre con el que se generaron el favicon y los
// iconos del teléfono, así que la marca de adentro de la app y la del ícono
// son la misma imagen y no dos parecidas.
// ============================================================================
import { useId } from 'react';
import type { CSSProperties } from 'react';

const TRAZADO = 'M4630.25 5426.55l-342.49 0c-187.7,0 -330.93,-50.34 -428.06,-151.05 -61.96,-64.76 -104.68,-147.92 -127.08,-248.34 -38.86,73.11 -89.78,143.35 -152.85,209.49 -70.8,75.09 -161.33,136.02 -270.87,184.61 -109.44,48.59 -243.64,72.43 -402.53,72.43 -166.31,0 -318.58,-30.91 -458.55,-94.51 -139.95,-62.73 -251.92,-156.36 -336.71,-280.9 -83.97,-123.67 -126.78,-279.14 -126.78,-465.52 0,-200.51 54.35,-370.11 162.19,-509.69 107.84,-139.55 264.27,-246.43 470.07,-319.76 205.82,-73.31 454.41,-109.53 745.06,-109.53l323.44 0 0.05 -90.98c0,-184.6 -31.28,-322.42 -93.81,-412.53 -63.43,-90.98 -167.15,-136.02 -311.22,-136.02 -138.3,0 -244.47,38.87 -317.77,117.49 -72.43,78.61 -117.7,190.79 -133.36,335.67l-642.73 -118.53c-79.97,-15.43 -91.24,-29.95 -77.51,-80.05 32.13,-127.59 91.32,-250.8 173.62,-357.05 97.13,-124.54 232.16,-224.37 404.22,-298.55 172.05,-74.23 383.62,-111.3 633.9,-111.3 230.48,0 424.77,38.85 583.65,117.47 159.71,78.62 280.71,205.82 363.06,381.58 83.17,175.81 124.31,411.64 124.31,706.68l0 949.59c0,59.18 8.25,98.06 23.04,116.59 13.41,16.65 35.41,25.88 55.21,18.87l34.71 -12.31c49.09,-12.6 124.28,-35.54 124.28,51.57l1.51 534.58zm-945.1 -4245.58l94.8 576.89 -751.11 244.75c-51.87,16.88 -113.68,42.75 -127.57,-41.87l-66.64 -405.69 705.45 -404.72c51.4,-23.94 129.45,-64.55 145.07,30.64z';

export function Isotipo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="-336.70 -336.70 7287.98 7287.98"
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d={TRAZADO} />
    </svg>
  );
}

// ----------------------------------------------------------------------------
// EL TILDE
//
// El de la á, suelto. Es el mismo trazo de arriba, sin retocar: el segundo
// pedazo de TRAZADO, con el punto de partida pasado a absoluto para que se
// pueda dibujar sin la letra.
//
// Tiene dos esquinas redondas y dos filosas, cruzadas. Eso es lo que lo hace
// de Tadán y no un cuadrilátero cualquiera, y es la regla que siguen los
// cortes entre secciones: ver `Corte` en ui.tsx.
// ----------------------------------------------------------------------------
const TILDE = 'M3685.15 1180.97l94.8 576.89 -751.11 244.75c-51.87,16.88 -113.68,42.75 -127.57,-41.87l-66.64 -405.69 705.45 -404.72c51.4,-23.94 129.45,-64.55 145.07,30.64z';

export function Tilde({ className }: { className?: string }) {
  return (
    <svg viewBox="2834 1120 947 893" className={className} fill="currentColor" aria-hidden="true">
      <path d={TILDE} />
    </svg>
  );
}

// ----------------------------------------------------------------------------
// EL MOSAICO
//
// La misma á, grande y repetida. Llena a su contenedor, que tiene que ser
// `relative` y recortar lo que sobra.
//
// EL TAMAÑO Y LA INCLINACIÓN SALEN DE LA LÁMINA DEL PATRÓN (diciembre 2026),
// medidos sobre ella: una á encima de la otra, en columnas, con todo el paño
// girado casi ocho grados. Las filas bajan hacia la derecha y las letras se
// inclinan con ellas. Los números de abajo son los de la lámina llevada a una
// pantalla de 1440; en el celular se achica a la mitad para que se sigan
// viendo varias letras enteras y no pedazos de una.
//
// SE ENCIENDE DE IZQUIERDA A DERECHA, en diagonal. Del lado donde empieza a
// leerse el texto casi no está; del otro, donde no molesta a nadie, se ve. El
// degradé es una máscara sobre todo el paño y no una opacidad por letra: así
// el dibujo se carga una sola vez.
//
// `enCinta` lo hace correr sin parar, y va sólo en el encabezado de la página de
// entrada. Las letras avanzan sobre su propia fila, que ya está inclinada, así que
// parecen llevadas por una cinta. Se mueve exactamente un paso y vuelve a empezar:
// como cada letra cae donde estaba la siguiente, el salto no se ve. Lo que se
// mueve es el paño entero y no el patrón, que obligaría a redibujar todas las
// letras en cada cuadro; y la máscara queda quieta, afuera, para que el degradé no
// se vaya con ellas.
// ----------------------------------------------------------------------------
const LETRA = 224; // el alto de cada á, en píxeles
const PASO_X = 173; // cada cuánto se repite a lo ancho
const PASO_Y = 237; // y a lo alto
const GIRO = 7.7; // en grados, en el sentido del reloj
const AVANCE_X = PASO_X * Math.cos((GIRO * Math.PI) / 180);
const AVANCE_Y = PASO_X * Math.sin((GIRO * Math.PI) / 180);
const DEGRADE = 'linear-gradient(to bottom right, rgb(0 0 0 / 0.1), rgb(0 0 0 / 0.3) 50%, #000)';

export function Mosaico({
  className = '',
  chico = false,
  enCinta = false,
}: {
  className?: string;
  enCinta?: boolean;
  // A la mitad también en la computadora. Para una franja baja, como la de
  // arriba de Hoy: ahí una letra entera de 224 no entra y se ven pedazos.
  chico?: boolean;
}) {
  const id = 'mosaico-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <div
      aria-hidden="true"
      className={
        'pointer-events-none absolute left-0 top-0 h-[200%] w-[200%] origin-top-left scale-50 '
        + (chico ? '' : 'lg:h-full lg:w-full lg:scale-100 ') + className
      }
      style={{ maskImage: DEGRADE, WebkitMaskImage: DEGRADE }}
    >
      <svg
        className={'absolute ' + (enCinta ? 'anim-cinta' : 'inset-0 h-full w-full')}
        // En la cinta el paño arranca un paso antes, para que al correrse no
        // deje un hueco del lado de donde vienen.
        style={enCinta ? {
          left: -AVANCE_X,
          top: -AVANCE_Y,
          width: `calc(100% + ${AVANCE_X}px)`,
          height: `calc(100% + ${AVANCE_Y}px)`,
          '--avance': `${AVANCE_X}px, ${AVANCE_Y}px`,
        } as CSSProperties : undefined}
      >
        <defs>
          <pattern
            id={id}
            width={PASO_X}
            height={PASO_Y}
            patternUnits="userSpaceOnUse"
            patternTransform={`rotate(${GIRO})`}
          >
            {/* La letra mide 4373 de alto en el archivo de Astrid, con el centro
                en 3307. */}
            <path
              d={TRAZADO}
              fill="currentColor"
              transform={`translate(${PASO_X / 2} ${PASO_Y / 2}) scale(${LETRA / 4373}) translate(-3307 -3307)`}
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id})`} />
      </svg>
    </div>
  );
}
