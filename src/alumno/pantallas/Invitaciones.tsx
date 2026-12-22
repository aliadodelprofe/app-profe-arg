// ============================================================================
// Las invitaciones que esperan una respuesta.
//
// Van arriba de todo y antes que cualquier otra cosa, porque hasta que no se
// contesten el alumno no tiene nada más que hacer en la app — y porque aceptar
// es aceptar que le cobren.
//
// Se muestra con qué nombre lo anotaron, no solo de qué escuela: "te anotaron
// como Ana Pérez" es lo que le permite darse cuenta de que la invitación es
// para otra Ana.
// ============================================================================
import { useState } from 'react';
import { aceptarInvitacion, rechazarInvitacion } from '../datos';
import type { Invitacion, FormaDePago, MiFicha } from '../datos';
import { fecha, plata } from '../formato';
import { Avatar, Aviso, Boton, BotonSecundario } from '../../comun/ui';
import { Panel } from '../../comun/Tarjetas';

// Una forma de pago, dicha en castellano.
//
// La frase se arma acá y no en la base a propósito: componer castellano en SQL
// termina siendo imposible de corregir sin una migración.
// El monto va separado del resto porque es lo que se busca con la vista.
function comoTeCobran(f: FormaDePago): { monto: string; como: string } {
  const monto = f.precio === null ? 'Sin precio todavía' : plata(f.precio);
  if (f.modo === 'one_time') return { monto, como: 'un pago único' };
  if (f.modo === 'per_session') {
    return { monto, como: 'por clase' + (f.hasta ? `, hasta el ${fecha(f.hasta)}` : '') };
  }
  return { monto, como: 'por mes' + (f.desde ? `, desde el ${fecha(f.desde)}` : '') };
}

export default function Invitaciones({
  invitaciones,
  yo,
  alResponder,
}: {
  invitaciones: Invitacion[];
  // Quién es esta persona en las escuelas donde ya cursa, si cursa en alguna.
  yo?: MiFicha;
  alResponder: () => void;
}) {
  // Sin título: el encabezado ya dice cuántas invitaciones hay.
  return (
    <div className="flex flex-col gap-3">
      {invitaciones.map((i) => (
        <Tarjeta key={i.student_id} invitacion={i} yo={yo} alResponder={alResponder} />
      ))}
    </div>
  );
}

function Tarjeta({
  invitacion,
  yo,
  alResponder,
}: {
  invitacion: Invitacion;
  yo?: MiFicha;
  alResponder: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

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
        Te anotaron como <span className="font-semibold">{invitacion.anotado_como}</span> en{' '}
        <span className="font-semibold">{invitacion.grupos}</span>.
      </p>

      {/* Cómo le van a cobrar, antes de aceptar. Aceptar es aceptar que te
          cobren: que no diga cuánto ni cómo es pedirle a alguien que firme
          sin leer. */}
      {invitacion.formas_de_pago.length > 0 && (
        <div className="mt-4 rounded-2xl bg-acento-suave p-4">
          <p className="text-sm font-semibold text-acento">Cómo pagarías</p>
          <ul className="mt-1.5 flex flex-col gap-1.5">
            {invitacion.formas_de_pago.map((f, i) => {
              const { monto, como } = comoTeCobran(f);
              return (
                <li key={i} className="leading-snug">
                  <span className="plata text-xl font-bold tracking-[-0.025em] text-tinta">{monto}</span>{' '}
                  <span className="text-sm text-tenue">
                    {como}
                    {f.grupo && invitacion.formas_de_pago.length > 1 ? ` · ${f.grupo}` : ''}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <p className="mt-4 text-sm leading-snug text-tenue">
        Si aceptás, vas a ver tus clases y tu cuenta, y esta escuela va a poder cobrarte
        las clases que tomes. La forma de pago la podés cambiar después.
      </p>

      {error && <div className="mt-3"><Aviso>{error}</Aviso></div>}

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <Boton
          type="button" disabled={trabajando}
          onClick={() => responder(() => aceptarInvitacion(invitacion.student_id, yo))}
        >
          Sí, soy yo
        </Boton>
        <BotonSecundario
          type="button" disabled={trabajando}
          onClick={() => responder(() => rechazarInvitacion(invitacion.student_id))}
        >
          No soy yo
        </BotonSecundario>
      </div>
    </Panel>
  );
}
