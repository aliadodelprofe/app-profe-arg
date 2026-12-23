// ============================================================================
// Entrar o crear cuenta — lado del alumno.
//
// El correo importa más que en cualquier otra pantalla: es lo que enlaza al
// alumno con la ficha que su profe ya cargó. Si se registra con otro correo
// va a entrar a una app vacía, así que la pantalla se lo dice antes y no
// después.
//
// GOOGLE VA PRIMERO, y no por moda. Con correo y contraseña el alumno tiene que
// inventar una contraseña, salir de la app, abrir el mail, confirmar y volver.
// Cada uno de esos pasos pierde gente, y el que se cae ahí nunca llega a ver
// las clases que su profe ya le cargó. Con Google son dos toques y el correo
// viene verificado de fábrica.
//
// La advertencia del correo va en los dos caminos. Con Google es incluso más
// fácil equivocarse: el alumno aprieta sin mirar con qué cuenta está entrando,
// y si su Google es otro correo que el que le dio al profe, entra a una app
// vacía sin entender por qué.
// ============================================================================
import { useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../../lib/supabase';
import { Aviso, Campo, Texto, Boton } from '../../comun/ui';
import { errorDeCuenta } from '../../comun/erroresDeCuenta';
import { Puerta, BotonGoogle, OConTuCorreo, PrimeraVez } from '../../comun/Puerta';
import { PedirClave } from '../../comun/Clave';
import { LLEGADA } from '../../comun/llegada';

export default function Entrar() {
  const [creando, setCreando] = useState(false);
  // Con un enlace vencido se abre directo donde se pide otro.
  const [sinClave, setSinClave] = useState(LLEGADA.conEnlaceVencido);
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  // Supabase se lleva al alumno a Google y lo devuelve a esta misma dirección.
  // `redirectTo` tiene que estar habilitada en Authentication → URL
  // Configuration, si no Supabase lo devuelve al Site URL y puede caer en la
  // app vieja de la comunidad, que vive en la raíz.
  async function conGoogle() {
    setTrabajando(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/alumno` },
    });
    // Si salió bien, el navegador ya se fue a Google y esto no se ejecuta.
    if (error) {
      setError(errorDeCuenta(error));
      setTrabajando(false);
    }
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setTrabajando(true);
    setError(null);
    setAviso(null);

    if (creando) {
      // Sin decirle adónde volver, el enlace del correo dejaba en la portada: la cuenta
      // quedaba confirmada y la persona no se enteraba de que ya estaba adentro.
      const { error } = await supabase.auth.signUp({
        email,
        password: clave,
        options: { emailRedirectTo: `${window.location.origin}/alumno` },
      });
      if (error) setError(errorDeCuenta(error));
      else {
        setAviso(
          'Te mandamos un correo para confirmar tu cuenta. Abrilo y tocá el enlace: te trae ' +
          'de vuelta acá, ya adentro. Sin ese paso no podemos saber que ese correo es tuyo.',
        );
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password: clave });
      if (error) setError(errorDeCuenta(error));
    }
    setTrabajando(false);
  }

  if (sinClave) {
    return (
      <PedirClave
        correo={email} volverA="/alumno" saludo="Tus clases están acá."
        alVolver={() => { setSinClave(false); setError(null); }}
      />
    );
  }

  return (
    <Puerta
      saludo="Tus clases están acá."
      bajada="Cuándo es la próxima, qué vieron y cómo viene tu cuenta."
      titulo={creando ? 'Crear mi cuenta' : 'Entrar'}
    >
      <BotonGoogle onClick={conGoogle} trabajando={trabajando} />
      <p className="mt-2.5 text-sm leading-snug text-tenue">
        Entrá con la cuenta de Google que tenga el mismo correo que le diste a tu profe.
      </p>

      <OConTuCorreo />

      <form onSubmit={enviar} className="flex flex-col gap-3">
        <Campo
          etiqueta="Correo"
          ayuda={creando ? 'Usá el mismo correo que le diste a tu profe.' : undefined}
        >
          <Texto
            type="email" required autoComplete="email" value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Campo>

        <Campo etiqueta="Contraseña" ayuda={creando ? 'Mínimo 6 caracteres.' : undefined}>
          <Texto
            type="password" required minLength={6} value={clave}
            autoComplete={creando ? 'new-password' : 'current-password'}
            onChange={(e) => setClave(e.target.value)}
          />
        </Campo>
        {!creando && (
          <button
            type="button" onClick={() => setSinClave(true)}
            className="-mt-1 min-h-9 self-start text-sm font-medium text-acento underline decoration-acento/35 underline-offset-4 transition hover:decoration-acento"
          >
            Olvidé mi contraseña
          </button>
        )}

        <Boton type="submit" disabled={trabajando}>
          {trabajando ? 'Un segundo…' : creando ? 'Crear cuenta' : 'Entrar'}
        </Boton>
      </form>

      {error && <div className="mt-4"><Aviso>{error}</Aviso></div>}

      {aviso && (
        <p className="mt-4 rounded-2xl bg-acento-suave px-4 py-3.5 text-sm leading-snug text-tinta">
          {aviso}
        </p>
      )}

      <PrimeraVez
        creando={creando}
        alCambiar={() => { setCreando(!creando); setError(null); setAviso(null); }}
      />

      {/* La puerta equivocada tiene salida. La del profe ya la tenía; al que
          tocaba "Tomo clases" por error le quedaba el botón de atrás. */}
      <p className="mt-6 border-t border-linea pt-5 text-sm leading-relaxed text-tenue">
        ¿Das clases?{' '}
        <a href="/profe" className="text-acento underline">Entrá por acá</a>. Es la misma
        cuenta, no necesitás otro correo.
      </p>
    </Puerta>
  );
}
