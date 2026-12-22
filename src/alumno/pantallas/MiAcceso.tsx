// ============================================================================
// Cómo entro — el correo y la contraseña.
//
// Esto es del alumno, no del profesor. El profesor escribió un correo cuando
// lo anotó, pero esa persona puede cursar con varios profesores y su cuenta es
// una sola: el día que cambia de correo, lo cambia acá y le llega a todos.
//
// El correo NO se cambia escribiéndolo en la ficha. Se cambia en la cuenta:
// Supabase manda un enlace a la dirección nueva y no la cambia hasta que la
// persona lo abre. Esa vuelta no es burocracia — es lo que impide que alguien
// se ponga el correo de otro y se quede con sus invitaciones. Cuando vuelve a
// entrar, la app copia el correo verificado a sus fichas (migración 0030).
// ============================================================================
import { useState } from 'react';
import type { FormEvent } from 'react';
import { cambiarMiCorreo, cambiarMiClave } from '../datos';
import type { ReactNode } from 'react';
import { Aviso, Campo, Texto, Boton, BotonSecundario } from '../../comun/ui';
import { Panel, Rotulo } from '../../comun/Tarjetas';

export default function MiAcceso({ correo }: { correo: string }) {
  return (
    <>
      <Rotulo>Cómo entrás</Rotulo>
      <Panel>
        <Correo actual={correo} />
        <div className="my-5 border-t border-linea" />
        <Clave />
      </Panel>
    </>
  );
}

// El dato de un lado y "Cambiar" del otro: es algo que se hace una vez cada
// mucho, y un botón entero debajo de cada uno pesaba más que el dato.
function Renglon({ titulo, valor, alCambiar }: { titulo: string; valor: ReactNode; alCambiar?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm text-tenue">{titulo}</p>
        <p className="mt-0.5 font-medium leading-snug text-tinta [overflow-wrap:anywhere]">{valor}</p>
      </div>
      {alCambiar && (
        <button
          type="button" onClick={alCambiar} aria-label={`Cambiar ${titulo.toLowerCase()}`}
          className="min-h-9 shrink-0 rounded-full bg-acento-suave px-3.5 text-sm font-semibold text-acento transition hover:brightness-[0.97] active:scale-[0.97]"
        >
          Cambiar
        </button>
      )}
    </div>
  );
}

function Correo({ actual }: { actual: string }) {
  const [abierto, setAbierto] = useState(false);
  const [nuevo, setNuevo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (nuevo.trim().toLowerCase() === actual.toLowerCase()) {
      setError('Ese ya es tu correo.');
      return;
    }
    setTrabajando(true);
    setError(null);
    setAviso(null);
    try {
      await cambiarMiCorreo(nuevo);
      setAviso(
        `Te mandamos un correo a ${nuevo.trim()}. Abrilo y confirmá desde ahí. ` +
        'Hasta que lo hagas seguís entrando con el de siempre, y tus profes siguen ' +
        'viendo el viejo.',
      );
      setAbierto(false);
      setNuevo('');
    } catch (err) {
      setError((err as Error).message);
    }
    setTrabajando(false);
  }

  return (
    <div>
      <Renglon
        titulo="Tu correo"
        valor={actual}
        alCambiar={abierto ? undefined : () => { setAbierto(true); setAviso(null); }}
      />

      {aviso && (
        <p className="mt-3 rounded-xl bg-acento-suave px-4 py-3 text-sm leading-snug text-tinta">
          {aviso}
        </p>
      )}

      {abierto && (
        <form onSubmit={enviar} className="mt-4 flex flex-col gap-3">
          <Campo
            etiqueta="Correo nuevo"
            ayuda="Te vamos a mandar un enlace ahí para confirmar que es tuyo."
          >
            <Texto
              type="email" required value={nuevo}
              onChange={(e) => setNuevo(e.target.value)}
            />
          </Campo>

          {error && <Aviso>{error}</Aviso>}

          <div className="flex gap-2">
            <Boton type="submit" disabled={trabajando}>
              {trabajando ? 'Mandando…' : 'Mandarme el enlace'}
            </Boton>
            <BotonSecundario
              type="button"
              onClick={() => { setAbierto(false); setError(null); setNuevo(''); }}
            >
              Cancelar
            </BotonSecundario>
          </div>
        </form>
      )}
    </div>
  );
}

function Clave() {
  const [abierto, setAbierto] = useState(false);
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const [trabajando, setTrabajando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setTrabajando(true);
    setError(null);
    try {
      await cambiarMiClave(clave);
      setListo(true);
      setAbierto(false);
      setClave('');
      setTimeout(() => setListo(false), 4000);
    } catch (err) {
      setError((err as Error).message);
    }
    setTrabajando(false);
  }

  return (
    <div>
      <Renglon
        titulo="Tu contraseña"
        // Sin puntitos: quien entra con Google puede no tener ninguna, y acá no se sabe.
        valor="Para entrar con tu correo"
        alCambiar={abierto ? undefined : () => setAbierto(true)}
      />

      {listo && <p className="mt-2 text-sm text-acento">Listo, ya quedó cambiada.</p>}

      {abierto && (
        <form onSubmit={enviar} className="mt-4 flex flex-col gap-3">
          {/* Si entró con Google nunca tuvo una. Poner una no le saca Google:
              después puede entrar por cualquiera de los dos caminos. */}
          <Campo
            etiqueta="Contraseña nueva"
            ayuda="Mínimo 6 caracteres. Si entrás con Google, ponerte una no te saca Google."
          >
            <Texto
              type="password" required minLength={6} value={clave}
              onChange={(e) => setClave(e.target.value)}
            />
          </Campo>

          {error && <Aviso>{error}</Aviso>}

          <div className="flex gap-2">
            <Boton type="submit" disabled={trabajando}>
              {trabajando ? 'Guardando…' : 'Guardar'}
            </Boton>
            <BotonSecundario
              type="button"
              onClick={() => { setAbierto(false); setError(null); setClave(''); }}
            >
              Cancelar
            </BotonSecundario>
          </div>
        </form>
      )}
    </div>
  );
}
