// ============================================================================
// OLVIDÉ MI CONTRASEÑA
//
// Dos pantallas: pedir el enlace y, al volver del correo, elegir la nueva. Son las
// mismas para el profe y el alumno porque la cuenta es la misma; lo único que cambia es
// a qué lado de la app se vuelve.
// ============================================================================
import { useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { Aviso, Boton, Campo, Texto } from './ui';
import { Nota } from './Formulario';
import { Puerta } from './Puerta';
import { errorDeCuenta } from './erroresDeCuenta';
import { LLEGADA } from './llegada';

const claseEnlaceDeTexto =
  'font-semibold text-acento underline decoration-acento/35 underline-offset-4 transition hover:decoration-acento';

export function PedirClave({
  correo,
  volverA,
  saludo,
  alVolver,
}: {
  correo: string;                      // el que ya había escrito, para no pedirlo de nuevo
  volverA: '/profe' | '/alumno';
  saludo: string;
  alVolver: () => void;
}) {
  const [email, setEmail] = useState(correo);
  const [mandado, setMandado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  async function pedir(e: FormEvent) {
    e.preventDefault();
    setTrabajando(true);
    setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}${volverA}`,
    });
    if (error) setError(errorDeCuenta(error));
    else setMandado(email.trim());
    setTrabajando(false);
  }

  return (
    <Puerta
      saludo={saludo}
      bajada="Te mandamos un enlace a tu correo y elegís una contraseña nueva."
      titulo={mandado ? 'Revisá tu correo' : 'Olvidé mi contraseña'}
    >
      {mandado ? (
        // NO SE DICE SI ESE CORREO TIENE CUENTA. Contestarlo dejaría que cualquiera
        // averigüe quién usa la app probando direcciones.
        <>
          <p className="leading-snug text-tinta">
            Si <span className="font-semibold [overflow-wrap:anywhere]">{mandado}</span> tiene una
            cuenta, en unos minutos te llega un enlace para elegir la contraseña nueva.
          </p>
          <p className="mt-3 text-sm leading-snug text-tenue">
            Mirá también en spam. El enlace sirve una sola vez y vence en un rato.
          </p>
          <p className="mt-6 text-tenue">
            ¿No te llegó?{' '}
            <button type="button" className={claseEnlaceDeTexto} onClick={() => setMandado(null)}>
              Pedir otro
            </button>
          </p>
        </>
      ) : (
        <>
          {LLEGADA.conEnlaceVencido && (
            <div className="mb-5">
              {/* Puede ser cualquiera de los dos correos, y no hay forma de saber cuál. */}
              <Nota>
                Ese enlace ya se usó o venció. Si era para confirmar tu cuenta, probá entrar: puede
                que ya esté lista. Si era por la contraseña, pedí uno nuevo acá.
              </Nota>
            </div>
          )}
          <form onSubmit={pedir} className="flex flex-col gap-3">
            <Campo etiqueta="Correo" ayuda="El que usás para entrar.">
              <Texto
                type="email" required autoComplete="email" autoFocus value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Campo>
            <Boton type="submit" disabled={trabajando}>
              {trabajando ? 'Un segundo…' : 'Mandarme el enlace'}
            </Boton>
          </form>
          {error && <div className="mt-4"><Aviso>{error}</Aviso></div>}
          <p className="mt-4 text-sm leading-snug text-tenue">
            Si entrás con Google no la necesitás: volvé y tocá ese botón.
          </p>
        </>
      )}

      <p className="mt-6 border-t border-linea pt-5">
        <button
          type="button" className={claseEnlaceDeTexto}
          onClick={() => { LLEGADA.conEnlaceVencido = false; alVolver(); }}
        >
          Volver a entrar
        </button>
      </p>
    </Puerta>
  );
}

// Ya está adentro: el enlace del correo abrió la sesión. Por eso puede elegir la nueva
// sin escribir la vieja, y por eso al terminar entra directo.
export function NuevaClave({
  correo,
  saludo,
  alTerminar,
}: {
  correo: string;
  saludo: string;
  alTerminar: () => void;
}) {
  const [clave, setClave] = useState('');
  const [aLaVista, setALaVista] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    const { error } = await supabase.auth.updateUser({ password: clave });
    if (error) {
      setError(errorDeCuenta(error));
      setGuardando(false);
      return;
    }
    LLEGADA.aCambiarLaClave = false;
    alTerminar();
  }

  return (
    <Puerta
      saludo={saludo}
      bajada="Elegí la contraseña con la que vas a entrar de ahora en más."
      titulo="Tu contraseña nueva"
    >
      <form onSubmit={guardar} className="flex flex-col gap-3">
        {/* Escondido pero presente: con esto el teléfono sabe de qué cuenta es la clave
            que ofrece guardar. */}
        <input
          type="email" autoComplete="username" value={correo} readOnly
          tabIndex={-1} aria-hidden="true" className="sr-only"
        />
        <Campo etiqueta="Contraseña nueva" ayuda="Mínimo 6 caracteres.">
          <Texto
            type={aLaVista ? 'text' : 'password'} required minLength={6} autoFocus
            autoComplete="new-password" value={clave}
            onChange={(e) => setClave(e.target.value)}
          />
        </Campo>
        {/* Verla en vez de escribirla dos veces: el que viene acá ya se la olvidó una. */}
        <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm text-tinta">
          <input
            type="checkbox" checked={aLaVista} onChange={(e) => setALaVista(e.target.checked)}
            className="h-5 w-5 shrink-0 accent-[var(--color-acento)]"
          />
          Mostrar la contraseña
        </label>
        <Boton type="submit" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar y entrar'}
        </Boton>
      </form>
      {error && <div className="mt-4"><Aviso>{error}</Aviso></div>}
      <p className="mt-6 text-sm leading-snug text-tenue">
        Es para la cuenta de <span className="text-tinta [overflow-wrap:anywhere]">{correo}</span>.
      </p>
    </Puerta>
  );
}
