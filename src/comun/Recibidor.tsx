// ============================================================================
// EL RECIBIDOR — lo primero que se ve después de entrar
//
// "Tus espacios" del profe, "Mis escuelas" del alumno, y las dos pantallas en
// las que todavía no hay ninguna. Tienen algo en común: están POR ENCIMA de
// cualquier escuela, así que acá la marca que manda es la nuestra.
//
// Por eso llevan el petróleo y el mosaico. Se venía de la portada y de la
// puerta, las dos con ese color a pantalla llena, y se caía en una hoja en
// blanco con una lista: parecía que uno se había ido a otro sitio. La franja es
// el último escalón, y de acá para adentro manda la escuela.
//
// EL PETRÓLEO ES EL MISMO EN CLARO Y EN OSCURO. En oscuro el acento se aclara
// para que un enlace se lea sobre negro, y a todo el ancho esa versión es una
// franja celeste que encandila. `enPetroleo` fija los dos colores para lo que
// tenga adentro, y nada más.
// ============================================================================
import { useLayoutEffect } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Avatar, Corte, enPetroleo, Marca } from './ui';
import { Mosaico } from './Isotipo';

export function Recibidor({
  titulo,
  bajada,
  correo,
  derecha,
  conMenu = false,
}: {
  titulo: string;
  bajada?: string;
  correo: string;
  derecha?: ReactNode;
  // En la computadora el menú de arriba ya trae el logo, y con el de acá eran
  // dos uno abajo del otro. En el celular el menú va abajo y sin logo, así que
  // ahí este hace falta.
  conMenu?: boolean;
}) {
  // La barra del navegador del celular, del mismo color que la franja.
  useLayoutEffect(() => {
    const barra = document.querySelector('meta[name="theme-color"]');
    const antes = barra?.getAttribute('content') ?? null;
    barra?.setAttribute('content', '#23627d');
    return () => { if (antes !== null) barra?.setAttribute('content', antes); };
  }, []);

  return (
    <header className="relative" style={enPetroleo as CSSProperties}>
      {/* El color termina un poco antes que la franja: lo que falta ya lo pinta
          el corte, y si llegara hasta el borde asomaría una rayita. */}
      <div className="absolute inset-x-0 bottom-1 top-0 overflow-hidden bg-acento">
        <Mosaico className="text-sobre-acento/[0.14]" />
      </div>
      <div className={'relative mx-auto w-full max-w-2xl px-5 pt-6 ' + (conMenu ? 'sm:pt-20' : 'sm:pt-8')}>
        <div className={'flex min-h-11 items-center justify-between gap-4' + (conMenu ? ' sm:hidden' : '')}>
          <Marca tam="grande" margen="ninguno" negativa />
          {derecha}
        </div>
        <h1
          className={'text-balance text-5xl font-bold leading-[0.98] tracking-[-0.05em] text-sobre-acento sm:text-6xl mt-8'
            + (conMenu ? ' sm:mt-0' : ' sm:mt-12')}
        >
          {titulo}
        </h1>
        {bajada && (
          <p className="mt-3 text-pretty text-lg leading-snug text-sobre-acento/85 sm:text-xl">{bajada}</p>
        )}
        <p className="mt-3 truncate text-sm text-sobre-acento/75">Entraste como {correo}</p>
      </div>
      <div className="relative mt-3">
        <Corte
          forma="termina" desde="transparent" hasta="var(--color-fondo)"
          alto="h-[10.42vw] max-h-28"
        />
      </div>
    </header>
  );
}

// ----------------------------------------------------------------------------
// UNA ESCUELA PARA ENTRAR
//
// Acá sí van en tarjetas y no en renglones, que es lo que usa el resto de la
// app: son dos o tres, no se comparan entre ellas y cada una es una puerta. Una
// lista de dos renglones en una pantalla vacía parecía que faltaba algo.
//
// `destacada` es la que tiene clase hoy. Cambia el color y nada más: la forma es la
// misma que las otras, porque sigue siendo una escuela como las otras.
// ----------------------------------------------------------------------------
export function Entrada({
  nombre,
  foto,
  detalle,
  valor,
  bajoValor,
  destacada = false,
  alTocar,
}: {
  nombre: string;
  foto?: string | null;
  detalle?: ReactNode;
  valor?: ReactNode;
  bajoValor?: string;
  destacada?: boolean;
  alTocar: () => void;
}) {
  return (
    <button
      type="button"
      onClick={alTocar}
      className={
        'group flex w-full items-center gap-3.5 rounded-2xl px-4 py-5 text-left sm:gap-4 sm:px-5 shadow-apoyo transition duration-200 '
        + 'hover:-translate-y-0.5 hover:shadow-flota active:translate-y-0 active:scale-[0.99] '
        + (destacada ? 'bg-acento-suave' : 'bg-panel')
      }
    >
      <Avatar nombre={nombre} foto={foto} tam="medio" />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-lg font-bold leading-snug tracking-[-0.02em] text-tinta">
          {nombre}
        </span>
        {detalle && (
          <span className="mt-0.5 line-clamp-3 text-sm leading-snug text-tenue">{detalle}</span>
        )}
      </span>
      {valor && (
        <span className="shrink-0 text-right">
          <span className="plata block font-semibold leading-snug">{valor}</span>
          {bajoValor && <span className="block text-xs text-tenue">{bajoValor}</span>}
        </span>
      )}
      <svg
        viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"
        className="h-5 w-5 shrink-0 text-acento transition-transform duration-200 group-hover:translate-x-1"
      >
        <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
