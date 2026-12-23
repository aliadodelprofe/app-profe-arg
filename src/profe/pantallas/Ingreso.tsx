// ============================================================================
// Entrar o crear cuenta — lado del profesor.
//
// Hasta ahora esta pantalla solo sabía entrar: para tener una cuenta de
// profesor había que crearla a mano en Supabase. Eso alcanzaba mientras el
// único profesor era el que escribía la app, y dejó de alcanzar en el momento
// en que hubo que mostrársela a otro.
//
// Crear la cuenta no crea la escuela. Son dos cosas distintas y conviene que
// se sientan distintas: la cuenta sos vos, el espacio es tu proyecto. Después
// de confirmar el correo, la app pide el nombre del espacio y recién ahí
// empieza a existir una escuela.
// ============================================================================
import { useState } from 'react';
import type { FormEvent } from 'react';
import { supabase } from '../../lib/supabase';
import { Aviso, Campo, Texto, Boton } from '../../comun/ui';
import { errorDeCuenta } from '../../comun/erroresDeCuenta';
import { Puerta, BotonGoogle, OConTuCorreo, PrimeraVez } from '../../comun/Puerta';
import { PedirClave } from '../../comun/Clave';
import { LLEGADA } from '../../comun/llegada';

export default function Ingreso() {
  const [creando, setCreando] = useState(false);
  // Con un enlace vencido se abre directo donde se pide otro.
  const [sinClave, setSinClave] = useState(LLEGADA.conEnlaceVencido);
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  // Supabase devuelve a esta misma dirección. `redirectTo` tiene que estar
  // habilitada en Authentication → URL Configuration; si no, Supabase lo
  // devuelve al Site URL y puede caer en la app vieja de la comunidad, que
  // vive en la raíz.
  async function conGoogle() {
    setTrabajando(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/profe` },
    });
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
        options: { emailRedirectTo: `${window.location.origin}/profe` },
      });
      if (error) setError(errorDeCuenta(error));
      else {
        setAviso(
          'Te mandamos un correo para confirmar tu cuenta. Abrilo y tocá el enlace: te trae ' +
          'de vuelta acá, ya adentro. Lo primero que vas a hacer es crear tu escuela.',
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
        correo={email} volverA="/profe" saludo="Hola, profe."
        alVolver={() => { setSinClave(false); setError(null); }}
      />
    );
  }

  return (
    <Puerta
      saludo="Hola, profe."
      bajada="Tus clases, tus alumnos y tus cobros, en un solo lugar."
      titulo={creando ? 'Crear mi cuenta' : 'Entrar'}
    >
      <BotonGoogle onClick={conGoogle} trabajando={trabajando} />

      <OConTuCorreo />

      <form onSubmit={enviar} className="flex flex-col gap-3">
        <Campo etiqueta="Correo">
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

      {/* La misma cuenta sirve para los dos lados. Decirlo acá evita que
          alguien que ya es alumno se cree un segundo usuario con otro
          correo para poder dar clases. */}
      <p className="mt-6 border-t border-linea pt-5 text-sm leading-relaxed text-tenue">
        ¿Venís a ver tus clases como alumno?{' '}
        <a href="/alumno" className="text-acento underline">Entrá por acá</a>. Es la
        misma cuenta: si das clases y además tomás, no necesitás dos correos.
      </p>
    </Puerta>
  );
}
