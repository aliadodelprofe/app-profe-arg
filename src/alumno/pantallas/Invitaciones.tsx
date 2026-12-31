// ============================================================================
// Las invitaciones que esperan una respuesta.
//
// Van arriba de todo y antes que cualquier otra cosa, porque hasta que no se
// contesten el alumno no tiene nada más que hacer en la app — y porque aceptar
// es aceptar que le cobren.
//
// ACÁ PONE SU NOMBRE Y ELIGE CÓMO PAGA (migración 0050). Antes las dos cosas las
// cargaba el profe, y ninguna era suya. Si el profe igual puso un nombre, viene
// escrito: es lo que le permite darse cuenta de que la invitación es para otra Ana.
// Y si ya cursa en otra escuela no se le pregunta, porque ya lo dijo una vez.
// ============================================================================
import { useState } from 'react';
import type { FormEvent } from 'react';
import { aceptarInvitacion, rechazarInvitacion } from '../datos';
import type { Invitacion, FormaDePago, MiFicha, Modo } from '../datos';
import { diaYMesCorto, hoyISO, plata } from '../formato';
import { Avatar, Aviso, Boton, BotonSecundario, Campo, Texto } from '../../comun/ui';
import { Elegir } from '../../comun/Formulario';
import { Panel } from '../../comun/Tarjetas';
import { hayQueElegir, opcionesDe } from './ElegirComoPago';

// El grupo que tiene una sola forma de pago, dicha en castellano.
//
// La frase se arma acá y no en la base a propósito: componer castellano en SQL
// termina siendo imposible de corregir sin una migración.
// El monto va separado del resto porque es lo que se busca con la vista.
function comoTeCobran(f: FormaDePago): { monto: string; como: string } {
  const precio = { per_session: f.por_clase, per_period: f.por_mes, one_time: f.todo_junto }[f.modo];
  const monto = precio === null ? 'Sin precio todavía' : plata(precio);
  if (f.modo === 'one_time') return { monto, como: 'un pago único' };
  if (f.modo === 'per_session') return { monto, como: 'por clase' };
  return {
    monto,
    // Sin el año: es el 1 del mes que viene.
    como: 'por mes' + (f.desde && f.desde > hoyISO() ? `, desde el ${diaYMesCorto(f.desde, f.desde)}` : ''),
  };
}

export default function Invitaciones({
  invitaciones,
  yo,
  nombreSugerido,
  alResponder,
}: {
  invitaciones: Invitacion[];
  // Quién es esta persona en las escuelas donde ya cursa, si cursa en alguna.
  yo?: MiFicha;
  nombreSugerido: string;       // el de Google, si entró con Google
  alResponder: () => void;
}) {
  // Sin título: el encabezado ya dice cuántas invitaciones hay.
  return (
    <div className="flex flex-col gap-3">
      {invitaciones.map((i) => (
        <Tarjeta
          key={i.student_id} invitacion={i} yo={yo} nombreSugerido={nombreSugerido}
          alResponder={alResponder}
        />
      ))}
    </div>
  );
}

function Tarjeta({
  invitacion,
  yo,
  nombreSugerido,
  alResponder,
}: {
  invitacion: Invitacion;
  yo?: MiFicha;
  nombreSugerido: string;
  alResponder: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const [nombre, setNombre] = useState(
    yo?.full_name ?? invitacion.anotado_como ?? nombreSugerido,
  );
  const [elegidas, setElegidas] = useState<Record<string, Modo>>({});

  const aElegir = invitacion.formas_de_pago.filter(hayQueElegir);
  const fijas = invitacion.formas_de_pago.filter((f) => !hayQueElegir(f));
  const varios = invitacion.formas_de_pago.length > 1;

  function aceptar(e: FormEvent) {
    e.preventDefault();
    const falta = aElegir.find((f) => !elegidas[f.grupo_id]);
    if (falta) {
      setError(varios ? `Elegí cómo querés pagar ${falta.grupo}.` : 'Elegí cómo querés pagar.');
      return;
    }
    responder(() => aceptarInvitacion(
      invitacion.student_id,
      nombre.trim(),
      aElegir.map((f) => ({ grupo_id: f.grupo_id, modo: elegidas[f.grupo_id] })),
      yo,
    ));
  }

  async function responder(accion: () => Promise<void>) {
    setTrabajando(true);
    setError(null);
    try {
      await accion();
      alResponder();
    } catch (e) {
      setError((e as Error).message);
      setTrabajando(false);
    }
  }

  return (
    <Panel>
      <div className="flex items-center gap-4">
        <Avatar nombre={invitacion.escuela} tam="medio" escuela />
        <div className="min-w-0">
          <p className="text-xl font-bold leading-tight tracking-[-0.025em] text-tinta">{invitacion.escuela}</p>
          {invitacion.disciplina && (
            <p className="mt-0.5 text-sm leading-snug text-tenue">{invitacion.disciplina}</p>
          )}
        </div>
      </div>

      <p className="mt-4 leading-snug text-tinta">
        Te anotaron{' '}
        {yo && invitacion.anotado_como && (
          <>como <span className="font-semibold">{invitacion.anotado_como}</span> </>
        )}
        en <span className="font-semibold">{invitacion.grupos}</span>.
      </p>

      <form onSubmit={aceptar}>
      {!yo && (
        <div className="mt-5">
          <Campo etiqueta="Tu nombre" ayuda="Así te ve tu profe en la lista.">
            <Texto
              required value={nombre} autoComplete="name" placeholder="Nombre y apellido"
              onChange={(e) => setNombre(e.target.value)}
            />
          </Campo>
        </div>
      )}

      {/* Cómo le van a cobrar, antes de aceptar. Aceptar es aceptar que te
          cobren: que no diga cuánto ni cómo es pedirle a alguien que firme
          sin leer. */}
      {aElegir.map((f) => (
        <div key={f.grupo_id} className="mt-5">
          <Elegir<Modo>
            etiqueta={varios ? `Cómo querés pagar ${f.grupo}` : 'Cómo querés pagar'}
            valor={elegidas[f.grupo_id] ?? null}
            alElegir={(m) => { setElegidas((e) => ({ ...e, [f.grupo_id]: m })); setError(null); }}
            opciones={opcionesDe(f)}
          />
        </div>
      ))}

      {fijas.length > 0 && (
        <div className="mt-5 rounded-2xl bg-acento-suave p-4">
          <p className="text-sm font-semibold text-acento">Cómo se paga</p>
          <ul className="mt-1.5 flex flex-col gap-1.5">
            {fijas.map((f) => {
              const { monto, como } = comoTeCobran(f);
              return (
                <li key={f.grupo_id} className="leading-snug">
                  <span className="plata text-xl font-bold tracking-[-0.025em] text-tinta">{monto}</span>{' '}
                  <span className="text-sm text-tenue">
                    {como}
                    {varios ? ` · ${f.grupo}` : ''}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <p className="mt-4 text-sm leading-snug text-tenue">
        Al aceptar vas a ver tus clases y tus pagos, incluidas las clases que ya tomaste.
        {invitacion.formas_de_pago.some((f) => f.por_clase !== null && f.por_mes !== null)
          && ' Cómo pagás, lo podés cambiar después.'}
      </p>

      {error && <div className="mt-3"><Aviso>{error}</Aviso></div>}

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <Boton type="submit" disabled={trabajando}>
          {trabajando ? 'Un momento…' : 'Aceptar'}
        </Boton>
        <BotonSecundario
          type="button" disabled={trabajando}
          onClick={() => responder(() => rechazarInvitacion(invitacion.student_id))}
        >
          No soy yo
        </BotonSecundario>
      </div>
      </form>
    </Panel>
  );
}
