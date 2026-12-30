// ============================================================================
// Pausar a un alumno, y reanudarlo  (migración 0056)
//
// Es de la escuela entera. Se llega desde el alumno en un grupo y desde lo que debe en
// Cobros, que es donde aparece la conversación: por eso vive aparte.
//
// Dice qué va a pasar antes de tocar, y qué va a leer el alumno: el profe tiene que saber
// que la app no le habla de la deuda.
// ============================================================================
import { useState } from 'react';
import { pausarAlumno, reanudarAlumno } from '../datos';
import type { Alumno } from '../datos';
import { Aviso, Boton, BotonSecundario } from '../../comun/ui';

export default function Pausa({
  alumno, alTerminar, alCancelar,
}: {
  alumno: Pick<Alumno, 'id' | 'paused_at'>;
  alTerminar: () => void;
  alCancelar: () => void;
}) {
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enPausa = alumno.paused_at !== null;

  const renglones = enPausa
    ? [
        'Vuelve a aparecer al tomar asistencia, en todos sus grupos.',
        'Si paga por clase, se le cobra desde la próxima. Las que se perdió, no.',
        'Si paga por mes, se le cobra la cuota de este mes, entera.',
      ]
    : [
        'No se le cobra nada nuevo, ni clases ni cuotas. Lo que debe, lo sigue debiendo.',
        'No aparece al tomar asistencia, en ninguno de tus grupos. Conserva su lugar y lo que vio.',
        'En su app lee: "Tu lugar está en pausa. Hablá con tu profe".',
      ];

  async function guardar() {
    setTrabajando(true);
    setError(null);
    try {
      await (enPausa ? reanudarAlumno : pausarAlumno)(alumno.id);
      alTerminar();
    } catch (e) {
      setError((e as Error).message);
      setTrabajando(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <Aviso>{error}</Aviso>}
      <ul className="flex list-disc flex-col gap-2 pl-5 leading-snug text-tinta marker:text-tenue">
        {renglones.map((r) => <li key={r}>{r}</li>)}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Boton type="button" disabled={trabajando} onClick={guardar}>
          {enPausa ? 'Sí, reanudar' : 'Sí, pausar'}
        </Boton>
        <BotonSecundario type="button" onClick={alCancelar}>No</BotonSecundario>
      </div>
    </div>
  );
}
