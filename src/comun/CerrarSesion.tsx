// ============================================================================
// CERRAR SESIÓN, PREGUNTANDO ANTES
//
// Un toque sin querer dejaba a la persona afuera, y volver a entrar es acordarse de la
// contraseña. Todos los botones de salir pasan por acá: si mañana aparece otro, que
// use esto y no `signOut` directo.
// ============================================================================
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '../lib/supabase';
import { Aviso, Confirmacion } from './ui';
import { errorDeCuenta } from './erroresDeCuenta';

export function ConfirmarSalida({ alCancelar }: { alCancelar: () => void }) {
  const [saliendo, setSaliendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function salir() {
    setSaliendo(true);
    setError(null);
    // Si sale bien no hay nada más que hacer: la app se entera sola y muestra la entrada.
    // `local`: sólo en este dispositivo. Sin eso Supabase cierra la sesión en todos, y
    // salir en la computadora te sacaba también del celular.
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) {
      setError(errorDeCuenta(error));
      setSaliendo(false);
    }
  }

  return (
    <Confirmacion
      titulo="¿Cerrar sesión?"
      confirmar="Cerrar sesión" haciendo="Cerrando…"
      trabajando={saliendo} alConfirmar={salir} alCancelar={alCancelar}
    >
      Es sólo en este dispositivo. Para volver vas a tener que entrar de nuevo, con Google
      o con tu contraseña.
      {error && <div className="mt-3"><Aviso>{error}</Aviso></div>}
    </Confirmacion>
  );
}

// El de las pantallas que abren con la franja petróleo, cuando todavía no se entró a
// ninguna escuela y no hay foto que tocar.
export function Salir() {
  const [preguntando, setPreguntando] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setPreguntando(true)}
        className="inline-flex min-h-11 items-center rounded-xl border border-sobre-acento/45 bg-acento px-4 py-2.5 text-sm font-medium text-sobre-acento transition hover:border-sobre-acento active:scale-[0.97]"
      >
        Salir
      </button>
      {/* Afuera de la franja: adentro heredaba sus colores, que son fijos, y en modo
          oscuro el botón salía de otro color que en el resto de la app. */}
      {preguntando && createPortal(
        <ConfirmarSalida alCancelar={() => setPreguntando(false)} />,
        document.body,
      )}
    </>
  );
}
