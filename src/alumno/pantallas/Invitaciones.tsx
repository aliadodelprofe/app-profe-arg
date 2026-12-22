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
import { Aviso, Boton, BotonSecundario } from '../../comun/ui';

// Una forma de pago, dicha en castellano.
//
// La frase se arma acá y no en la base a propósito: componer castellano en SQL
// termina siendo imposible de corregir sin una migración.
function comoTeCobran(f: FormaDePago): string {
  const precio = f.precio === null ? 'a precio sin definir' : plata(f.precio);

  if (f.modo === 'one_time') return `Un pago único de ${precio}`;

  if (f.modo === 'per_session') {
    const base = `${precio} por clase`;
    return f.hasta ? `${base}, hasta el ${fecha(f.hasta)}` : base;
  }

  const base = `Cuota mensual de ${precio}`;
  return f.desde ? `${base}, desde el ${fecha(f.desde)}` : base;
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
  return (
    <div className="mb-8">
      {/* El título pesa como título. En minúsculas y en gris chiquito era una
          etiqueta de formulario, no el encabezado de lo que pasó. */}
      <h2 className="mb-3 text-xl font-bold tracking-[-0.02em] text-tinta">
        {invitaciones.length === 1 ? 'Te anotaron en un curso' : 'Te anotaron en unos cursos'}
      </h2>
      <ul className="divide-y divide-linea border-t border-linea">
        {invitaciones.map((i) => (
          <li key={i.student_id}>
            <Fila invitacion={i} yo={yo} alResponder={alResponder} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Fila({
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
    <div className="py-4">
      <p className="font-medium text-tinta">{invitacion.escuela}</p>
      <p className="text-sm text-tenue">
        Te anotaron como <span className="text-tinta">{invitacion.anotado_como}</span> en{' '}
        {invitacion.grupos}.
      </p>

      {/* Cómo le van a cobrar, antes de aceptar. Aceptar es aceptar que te
          cobren: que no diga cuánto ni cómo es pedirle a alguien que firme
          sin leer. */}
      {invitacion.formas_de_pago.length > 0 && (
        <ul className="mt-2 flex flex-col gap-0.5">
          {invitacion.formas_de_pago.map((f, i) => (
            <li key={i} className="text-sm text-acento">
              {comoTeCobran(f)}
              {f.grupo && invitacion.formas_de_pago.length > 1 && (
                <span className="text-tenue"> · {f.grupo}</span>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-2 text-xs text-tenue">
        Si aceptás vas a ver tus clases y tu estado de cuenta, y esta escuela va a poder
        cobrarte por las clases que tomes. Después podés pedirle a tu profe que te cambie
        la forma de pago.
      </p>

      {error && <div className="mt-2"><Aviso>{error}</Aviso></div>}

      <div className="mt-3 flex flex-wrap gap-2">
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
    </div>
  );
}
