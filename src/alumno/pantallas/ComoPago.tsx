// ============================================================================
// Cómo pago, y cuánto me saldría de la otra forma.
//
// Los dos precios se muestran siempre, no solo el que le toca. Es información
// que el alumno necesita para decidir y que hoy, sin la app, solo tiene el
// profesor. Mostrarla no es generosidad: un alumno que sabe que la cuota le
// conviene se compromete al mes, que es lo que el profesor quiere.
//
// Pero mostrarla SIEMPRE ABIERTA era otra cosa. Cada grupo ocupaba una tarjeta
// con dos precios, un párrafo de comparación, un botón grande y su letra
// chica: con dos grupos, media pantalla de "Pagos" era una decisión que se
// toma una vez cada varios meses. Ahora cada grupo es un renglón que dice cómo
// pagás y cuánto; el detalle y el cambio viven en una hoja, a un toque.
// ============================================================================
import { useState } from 'react';
import { cambiarFormaDePago } from '../datos';
import type { MiArreglo } from '../datos';
import { diaYMesCorto, plata, hoyISO } from '../formato';
import { diaYMes } from '../../comun/fechas';
import { Aviso, Boton, BotonSecundario, Confirmacion, Fila, Hoja } from '../../comun/ui';
import { PanelDeLista } from '../../comun/Tarjetas';
import { compararFormas, clasesPorAnioDe } from '../../comun/precios';

const nombre = (m: string) =>
  (m === 'per_session' ? 'por clase' : m === 'per_period' ? 'por mes' : 'pago único');

// El arreglo que rige hoy y el que espera, de la lista de tramos de un grupo.
// Es la misma idea que porAlumno() del lado del profesor: en la base un mismo
// grupo puede tener dos arreglos encadenados, y acá hay que decir cuál manda.
function tramos(arreglos: MiArreglo[], hoy: string) {
  return {
    vigente: arreglos.find(
      (a) => (!a.start_date || a.start_date <= hoy) && (!a.end_date || a.end_date >= hoy),
    ),
    futuro: arreglos.find((a) => a.start_date && a.start_date > hoy),
  };
}

export default function ComoPago({
  arreglos,
  alCambiar,
}: {
  arreglos: MiArreglo[];
  alCambiar: () => void;
}) {
  // Un bloque por grupo: el alumno piensa "en esta clase pago así".
  const porGrupo = new Map<string, MiArreglo[]>();
  arreglos.forEach((a) => {
    if (!a.grupo) return;
    porGrupo.set(a.grupo.id, [...(porGrupo.get(a.grupo.id) ?? []), a]);
  });

  const [abierto, setAbierto] = useState<MiArreglo[] | null>(null);

  if (porGrupo.size === 0) return null;

  const hoy = hoyISO();

  return (
    <>
      <PanelDeLista titulo="Cómo pagás">
        {[...porGrupo.values()].map((lista) => {
          const grupo = lista[0].grupo!;
          const { vigente, futuro } = tramos(lista, hoy);
          const modo = vigente?.billing_mode ?? futuro?.billing_mode;
          const precio =
            modo === 'per_session' ? grupo.price_per_session
            : modo === 'per_period' ? grupo.price_per_period
            : grupo.price_one_time;

          return (
            <Fila
              key={grupo.id}
              titulo={grupo.name}
              // El cambio que ya pidió, o qué es. Que se toca lo dice la flecha.
              detalle={futuro?.start_date
                ? `${nombre(futuro.billing_mode)} desde el ${diaYMesCorto(futuro.start_date, futuro.start_date)}`
                : grupo.disciplina?.name}
              valor={plata(precio)}
              bajoValor={modo ? nombre(modo) : undefined}
              alTocar={() => setAbierto(lista)}
            />
          );
        })}
      </PanelDeLista>

      {abierto && (
        <Hoja titulo={abierto[0].grupo!.name} alCerrar={() => setAbierto(null)}>
          <Arreglo
            arreglos={abierto}
            alCambiar={() => { setAbierto(null); alCambiar(); }}
          />
        </Hoja>
      )}
    </>
  );
}

// ----------------------------------------------------------------------------
// El detalle de un grupo: cómo pagás hoy, qué pasa el mes que viene, cuánto te
// saldría de la otra forma, y el botón para cambiarlo.
// ----------------------------------------------------------------------------
function Arreglo({
  arreglos,
  alCambiar,
}: {
  arreglos: MiArreglo[];
  alCambiar: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const [preguntando, setPreguntando] = useState(false);
  const grupo = arreglos[0].grupo!;
  const hoy = hoyISO();

  const { vigente, futuro } = tramos(arreglos, hoy);

  // Lo que va a regir el mes que viene, que es lo único que todavía se puede
  // cambiar.
  const modoQueViene = futuro?.billing_mode ?? vigente?.billing_mode;

  const porClase = grupo.price_per_session;
  const porMes = grupo.price_per_period;
  const precioDe = (m: string) => (m === 'per_session' ? porClase : porMes);

  // La cuenta que decide. Se mide por año y no por mes a propósito: un mes no
  // tiene cuatro clases, tiene 4,33, y comparar contra cuatro le miente al
  // alumno un descuento más chico del que realmente le están dando.
  // Cuántas clases hay de verdad al año: en un grupo de martes y jueves venir
  // suelto cuesta el doble, y en uno quincenal cuesta la mitad. Sin contarlo,
  // la comparación le mostraba al alumno un descuento que no era el suyo.
  const comparacion = compararFormas(
    porClase, porMes, clasesPorAnioDe(grupo.horarios ?? []),
  );

  if (!modoQueViene || modoQueViene === 'one_time') {
    return <p className="text-tenue">Este grupo se paga una sola vez.</p>;
  }

  const otro = modoQueViene === 'per_session' ? 'per_period' : 'per_session';
  const precioOtro = otro === 'per_period' ? grupo.price_per_period : grupo.price_per_session;

  // El día 1 del mes que viene, que es lo que el cartel le promete. La
  // función en la base calcula el suyo por las suyas; si algún día dejan de
  // coincidir, el que manda es el de la base.
  const desde = new Date(Date.UTC(
    Number(hoy.slice(0, 4)),
    Number(hoy.slice(5, 7)), // mes 0-based + 1 = el que viene
    1,
  )).toISOString().slice(0, 10);

  async function cambiar() {
    setTrabajando(true);
    setError(null);
    try {
      await cambiarFormaDePago(grupo.id, otro as 'per_session' | 'per_period');
      setPreguntando(false);
      alCambiar();
    } catch (e) {
      setError((e as Error).message);
      setTrabajando(false);
      setPreguntando(false);
    }
  }

  // Qué dice cada precio de sí mismo: si es el de ahora, si es el que viene.
  const cuando = (m: string) => {
    if (futuro?.billing_mode === m && futuro.start_date && vigente?.billing_mode !== m) {
      return `Desde el ${diaYMesCorto(futuro.start_date, futuro.start_date)}`;
    }
    if (vigente?.billing_mode === m) {
      return futuro && futuro.billing_mode !== m && vigente.end_date
        ? `Hasta el ${diaYMesCorto(vigente.end_date, vigente.end_date)}`
        : 'Pagás así';
    }
    return null;
  };

  return (
    <div className="flex flex-col gap-4">
      {/* LOS DOS PRECIOS, SIEMPRE, y uno al lado del otro. Es la información que
          permite elegir, y en un párrafo había que armarse la cuenta de cabeza. El
          que rige va en celeste, que es como la app señala lo tuyo. */}
      <div className="grid grid-cols-2 gap-2">
        {(['per_period', 'per_session'] as const)
          .filter((m) => precioDe(m) !== null)
          .map((m) => {
            const esTuyo = cuando(m);
            return (
              <div
                key={m}
                className={
                  'rounded-2xl p-4 '
                  + (esTuyo ? 'bg-acento-suave' : 'ring-1 ring-linea ring-inset')
                }
              >
                <p className={'text-sm font-semibold ' + (esTuyo ? 'text-acento' : 'text-tenue')}>
                  {esTuyo ?? 'La otra forma'}
                </p>
                <p className="plata mt-2 text-2xl font-bold leading-none tracking-[-0.03em] text-tinta">
                  {plata(precioDe(m))}
                </p>
                <p className="mt-1 text-sm text-tenue">{nombre(m)}</p>
              </div>
            );
          })}
      </div>

      {/* EL AHORRO, Y NADA MÁS. Los dos precios ya están arriba en grande; acá los
          repetía en un párrafo y la plata que se ahorra quedaba al final, o ni
          estaba. Va por año porque es el número exacto: un mes puede tener cuatro
          clases o cinco, así que el de por mes es un promedio y se dice "unos".

          Más chico que los dos precios: primero está lo que se paga. */}
      {comparacion?.conviene && (
        <div className="rounded-2xl bg-fondo p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-tinta">
              {modoQueViene === 'per_period'
                ? 'Con la cuota mensual ahorrás'
                : 'Con la cuota mensual ahorrarías'}
            </p>
            {comparacion.porcentaje > 0 && (
              <span className="plata shrink-0 rounded-full bg-acento-suave px-2.5 py-1 text-xs font-semibold text-acento">
                {comparacion.porcentaje}% menos
              </span>
            )}
          </div>
          <p className="plata mt-1.5 text-xl font-bold leading-none tracking-[-0.025em] text-acento">
            {plata(comparacion.ahorroAnual)}{' '}
            <span className="text-sm font-normal tracking-normal text-tenue">al año</span>
          </p>
          <p className="mt-2 text-sm leading-snug text-tenue">
            Unos {plata(comparacion.ahorroAnual / 12)} por mes, por las mismas clases.
          </p>
        </div>
      )}

      {error && <Aviso>{error}</Aviso>}

      {precioOtro !== null && (
        <div className="grid">
          {/* Petróleo sólo si cambiar le conviene. Debajo de "ahorrás $88.000",
              el botón más fuerte de la hoja invitaba a dejar de ahorrarlos. */}
          {comparacion?.conviene && modoQueViene === 'per_period' ? (
            <BotonSecundario type="button" onClick={() => setPreguntando(true)} disabled={trabajando}>
              {trabajando ? 'Cambiando…' : `Pasarme a pagar ${nombre(otro)}`}
            </BotonSecundario>
          ) : (
            <Boton type="button" onClick={() => setPreguntando(true)} disabled={trabajando}>
              {trabajando ? 'Cambiando…' : `Pasarme a pagar ${nombre(otro)}`}
            </Boton>
          )}
          <p className="mt-2 text-center text-sm leading-snug text-tenue">
            Cambia el {diaYMes(desde, desde)}. Lo de este mes sigue igual.
          </p>
        </div>
      )}

      {preguntando && (
        <Confirmacion
          titulo={`Pasar a pagar ${nombre(otro)}`}
          confirmar={`Sí, pagar ${nombre(otro)}`}
          trabajando={trabajando}
          alConfirmar={cambiar}
          alCancelar={() => setPreguntando(false)}
        >
          <p>
            En <span className="text-tinta">{grupo.name}</span> vas a pasar a pagar{' '}
            <span className="text-acento">
              {plata(precioOtro)} {nombre(otro)}
            </span>{' '}
            desde el {diaYMes(desde, desde)}.
          </p>
          <p className="mt-2">
            Este mes sigue igual: pagás{' '}
            {plata(precioDe(modoQueViene))} {nombre(modoQueViene)}.
          </p>
        </Confirmacion>
      )}
    </div>
  );
}
