// ============================================================================
// ME PAGÓ — el profe anota un pago que la app no vio
//
// En efectivo, o de alguien que no usa la app. Sin esto un pago sólo existía si el
// alumno lo avisaba: al que no entra nunca la deuda le crecía para siempre, y esa
// plata no aparecía en Cobrado (migración 0052).
//
// Se abre en dos lugares: desde "Te deben", que es donde uno se acuerda de que ese ya
// le pagó, y desde la ficha del alumno en el grupo, que es donde está cuando le dan la
// plata en la mano. Trae sus propios datos para ser igual en los dos.
//
// EL MONTO VIENE PUESTO con lo que debe. Casi siempre pagan eso, y cuando no, se cambia.
//
// EL AVISO QUE ESPERA SE DICE ARRIBA. Si el alumno ya avisó una transferencia y el
// profe la anota acá en vez de confirmarla, la misma plata queda dos veces: una
// confirmada y otra esperando.
// ============================================================================
import { useState } from 'react';
import type { FormEvent } from 'react';
import { anotarPago, hoyISO, plata, traerCuentaDe } from '../datos';
import type { MetodoDePago, ResultadoConfirmacion } from '../datos';
import {
  Aviso, Boton, Campo, Cargando, EnEspera, Opciones, Texto, useCarga,
} from '../../comun/ui';
import { Acciones, Nota, Pregunta } from '../../comun/Formulario';

export default function MePago({
  alumnoId,
  alAnotar,
  alCerrar,
}: {
  alumnoId: string;
  alAnotar?: () => void;       // apenas se guarda, para que se actualice lo de atrás
  alCerrar: () => void;
}) {
  const cuenta = useCarga(() => traerCuentaDe(alumnoId), [alumnoId]);
  // En nulo, todavía no lo tocó: se muestra lo que debe.
  const [monto, setMonto] = useState<string | null>(null);
  const [cuando, setCuando] = useState(hoyISO());
  const [metodo, setMetodo] = useState<MetodoDePago>('cash');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [listo, setListo] = useState<{ monto: number; r: ResultadoConfirmacion } | null>(null);

  if (listo) {
    return (
      <div className="flex flex-col gap-4">
        <Nota>
          <p className="font-semibold">Anotado: {plata(listo.monto)}</p>
          <p className="mt-1">{comoQuedo(listo.r)}</p>
        </Nota>
        <div className="grid"><Boton type="button" onClick={alCerrar}>Listo</Boton></div>
        <p className="text-sm leading-snug text-tenue">
          Si te equivocaste, lo borrás desde Cobros, en "Cobrado".
        </p>
      </div>
    );
  }

  if (cuenta.error) return <Aviso>{cuenta.error}</Aviso>;
  if (!cuenta.datos) return <Cargando>Buscando lo que debe…</Cargando>;

  const { saldo, porVencer, pendiente } = cuenta.datos;
  // Lo avisado se descuenta: eso se confirma, no se anota de nuevo.
  const sugerido = saldo > 0 ? Math.max(saldo - pendiente, 0) : porVencer;
  const valor = monto ?? (sugerido > 0 ? String(sugerido) : '');

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      const r = await anotarPago(alumnoId, Number(valor), cuando, metodo);
      setListo({ monto: Number(valor), r });
      alAnotar?.();
    } catch (err) {
      setError((err as Error).message);
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} className="flex flex-col gap-4">
      {pendiente > 0 && (
        <EnEspera titulo={`Ya avisó que pagó ${plata(pendiente)}`}>
          Si es ese pago, no lo anotes acá: confirmalo en Cobros, en "A confirmar".
        </EnEspera>
      )}
      <Campo
        etiqueta="Cuánto te pagó"
        ayuda={saldo > 0 && sugerido === 0
          ? `Debe ${plata(saldo)}, y con lo que avisó queda al día.`
          : saldo > 0
          ? `${pendiente > 0 ? 'Sin contar lo que avisó, debe' : 'Debe'} ${plata(sugerido)}. Si te pagó otro monto, cambialo.`
          : porVencer > 0
            ? `No debe nada vencido. Lo próximo son ${plata(porVencer)}.`
            : 'No debe nada: le queda a favor y se descuenta de lo próximo.'}
      >
        <Texto
          type="number" inputMode="decimal" min="1" step="any" required value={valor}
          onChange={(e) => setMonto(e.target.value)}
        />
      </Campo>
      <Campo etiqueta="Qué día">
        <Texto
          type="date" required max={hoyISO()} value={cuando}
          onChange={(e) => setCuando(e.target.value)}
        />
      </Campo>
      <Pregunta etiqueta="Cómo">
        <Opciones<MetodoDePago>
          valor={metodo}
          alElegir={setMetodo}
          opciones={[
            { valor: 'cash', texto: 'En efectivo' },
            { valor: 'transfer', texto: 'Por transferencia' },
          ]}
        />
      </Pregunta>
      {error && <Aviso>{error}</Aviso>}
      {/* El monto en el botón, como al confirmar: es lo que evita un cero de más. */}
      <Acciones
        texto={Number(valor) > 0 ? `Anotar ${plata(Number(valor))}` : 'Anotar'}
        haciendo="Anotando…" trabajando={guardando} alCancelar={alCerrar}
      />
    </form>
  );
}

function comoQuedo(r: ResultadoConfirmacion): string {
  const aFavor = `${plata(r.sinImputar)} a favor, para lo próximo.`;
  if (r.imputado === 0) return `Le quedan ${aFavor}`;
  return `Se descontaron ${plata(r.imputado)} de lo que tenía para pagar.`
    + (r.sinImputar > 0 ? ` Le quedan ${aFavor}` : '');
}
