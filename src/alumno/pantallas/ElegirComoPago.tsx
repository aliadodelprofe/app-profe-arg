// ============================================================================
// CÓMO QUERÉS PAGAR
//
// Lo elige el alumno y no su profe (migración 0050). Se pregunta en dos lugares: en
// la invitación, y adentro de la escuela cuando a uno que ya estaba lo suman a otro
// grupo. Las dos usan estas opciones, para que digan lo mismo.
//
// NO VIENE NINGUNA MARCADA. Es plata: una opción ya elegida se acepta sin leer.
//
// Sólo se pregunta si hay algo que elegir. Con un precio solo, se muestra y listo.
// ============================================================================
import { useState } from 'react';
import { elegirFormaDePago } from '../datos';
import type { FormaDePago, Modo } from '../datos';
import { hoyISO, plata } from '../formato';
import { NOMBRE_MES } from '../../comun/fechas';
import { Aviso, Boton } from '../../comun/ui';
import { Elegir } from '../../comun/Formulario';
import { Panel } from '../../comun/Tarjetas';

// El cambio no siempre arranca este mes: si ya hubo clases, espera al que viene. Eso
// se dice ANTES de elegir, porque cambia lo que va a pagar en estos días.
//
// Lo que corre hasta ahí suele ser por clase, pero no siempre: si el alumno tardó en
// entrar, el profe pudo haberle puesto la cuota (migración 0051).
function cuandoArranca(f: FormaDePago, modo: Modo): string {
  if (modo === f.modo || f.modo === 'one_time') return '';
  if (f.cuota_desde.slice(0, 7) <= hoyISO().slice(0, 7)) return '';
  const mes = NOMBRE_MES[Number(f.cuota_desde.slice(5, 7)) - 1];
  return ` Desde el 1 de ${mes}; hasta ahí, ${f.modo === 'per_period' ? 'la cuota' : 'por clase'}.`;
}

export function opcionesDe(f: FormaDePago): { valor: Modo; titulo: string; detalle: string }[] {
  return [
    f.por_clase !== null && {
      valor: 'per_session' as Modo, titulo: 'Por clase',
      detalle: `${plata(f.por_clase)} cada clase.${cuandoArranca(f, 'per_session')}`,
    },
    f.por_mes !== null && {
      valor: 'per_period' as Modo, titulo: 'Por mes',
      detalle: `${plata(f.por_mes)} todos los meses.${cuandoArranca(f, 'per_period')}`,
    },
    f.todo_junto !== null && {
      valor: 'one_time' as Modo, titulo: 'Todo junto',
      detalle: `${plata(f.todo_junto)} una sola vez. Se paga ahora.`,
    },
  ].filter(Boolean) as { valor: Modo; titulo: string; detalle: string }[];
}

export const hayQueElegir = (f: FormaDePago): boolean => opcionesDe(f).length > 1;

// ----------------------------------------------------------------------------
// Adentro de la escuela: lo sumaron a un grupo y todavía no eligió.
// ----------------------------------------------------------------------------
export default function ElegirComoPago({
  forma,
  enHoja = false,
  alElegir,
}: {
  forma: FormaDePago;
  // Adentro de la hoja de una carpeta: sin caja, separado por una línea.
  enHoja?: boolean;
  alElegir: () => void;
}) {
  const [modo, setModo] = useState<Modo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    if (!modo) return;
    setGuardando(true);
    setError(null);
    try {
      await elegirFormaDePago(forma.grupo_id, modo);
      alElegir();
    } catch (e) {
      setError((e as Error).message);
      setGuardando(false);
    }
  }

  const cuerpo = (
    <>
      <h2 className="text-balance text-xl font-bold leading-tight tracking-[-0.025em] text-tinta">
        Te anotaron en {forma.grupo}
      </h2>
      <p className="mb-4 mt-1.5 text-sm leading-snug text-tenue">
        Hasta que elijas, se te cobra por clase.
      </p>
      <Elegir<Modo>
        etiqueta="Cómo querés pagar" valor={modo} alElegir={setModo} opciones={opcionesDe(forma)}
      />
      {error && <div className="mt-3"><Aviso>{error}</Aviso></div>}
      <div className="mt-4 grid">
        <Boton type="button" disabled={!modo || guardando} onClick={guardar}>
          {guardando ? 'Guardando…' : 'Pagar así'}
        </Boton>
      </div>
    </>
  );
  return enHoja
    ? <div className="-mx-5 mb-5 border-b border-linea px-5 pb-5">{cuerpo}</div>
    : <Panel>{cuerpo}</Panel>;
}
