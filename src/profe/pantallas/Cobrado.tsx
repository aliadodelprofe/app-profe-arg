// ============================================================================
// Lo que entró.
//
// El número del mes va primero y grande, y el detalle abajo. El orden no es
// estético: la pregunta que trae al profesor a esta pantalla casi siempre es
// "¿cómo vengo este mes?", y esa se responde con un número. "¿Este me pagó?"
// viene después y necesita la lista.
//
// La comparación con el mes anterior se muestra sin adjetivos. Un mes flojo no
// necesita que la app se lo subraye, y uno bueno tampoco necesita festejo: el
// profesor sabe leer dos números.
// ============================================================================
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Cobro } from '../datos';
import { borrarPagoAnotado, fecha, plata, mesDe, mesEnPalabras, hoyISO } from '../datos';
import { Aviso, Boton, BotonSecundario, Vacio, Dato, Esqueleto, Fila, Hoja, Interior } from '../../comun/ui';
import { ElegirPeriodo, PanelDeLista } from '../../comun/Tarjetas';

// De dónde salió, cuando no es una transferencia que avisó el alumno —que es lo común y
// no hace falta decirlo—.
function deDonde(c: Cobro): string | null {
  if (!c.loAnoteYo) return null;
  return c.metodo === 'cash' ? 'efectivo' : 'lo anotaste vos';
}

export default function Cobrado({
  cobros: datos,
  error,
  aviso,
  alBorrar,
}: {
  cobros: Cobro[] | null;
  error: string | null;
  aviso?: ReactNode;         // lo que Cobros tenga para decir, debajo de la hoja
  alBorrar: () => void;
}) {
  const cobros = datos ?? [];
  // Sólo se tocan los que anotó el profe, que son los que se pueden borrar.
  const [mirando, setMirando] = useState<Cobro | null>(null);
  const [mes, setMes] = useState(mesDe(hoyISO()));

  // Los meses que existen en los datos, más el actual aunque esté vacío: si
  // arrancó el mes y todavía no cobró nada, la respuesta correcta es "$0",
  // no una pantalla que se olvidó de este mes.
  const meses = [...new Set([mesDe(hoyISO()), ...cobros.map((c) => mesDe(c.fecha))])]
    .sort()
    .reverse();

  const delMes = cobros.filter((c) => mesDe(c.fecha) === mes);
  const total = delMes.reduce((s, c) => s + c.amount, 0);

  const anterior = mesAnterior(mes);
  const totalAnterior = cobros
    .filter((c) => mesDe(c.fecha) === anterior)
    .reduce((s, c) => s + c.amount, 0);

  const hayConQueComparar = totalAnterior > 0;
  const diferencia = total - totalAnterior;
  const porcentaje = hayConQueComparar ? Math.round((diferencia / totalAnterior) * 100) : 0;

  return (
    <>
      <Interior>
        {error && <Aviso>{error}</Aviso>}
        {!datos && !error && <Esqueleto />}
        {meses.length > 1 && (
          <ElegirPeriodo enHoja valor={mes} alElegir={setMes}>
            {meses.map((m) => (
              <option key={m} value={m}>{mesEnPalabras(m)}</option>
            ))}
          </ElegirPeriodo>
        )}
        {datos && (
          <Dato
            valor={plata(total)}
            al={`entraron en ${mesEnPalabras(mes)}` +
                (delMes.length > 0 ? ` · ${delMes.length} ${delMes.length === 1 ? 'pago' : 'pagos'}` : '')}
            tono={total > 0 ? 'ok' : 'normal'}
          >
            {hayConQueComparar && (
              <p className="mt-2 text-sm text-tenue">
                {diferencia === 0
                  ? `Igual que en ${mesEnPalabras(anterior)}.`
                  : `${plata(Math.abs(diferencia))} ${diferencia > 0 ? 'más' : 'menos'} que en ` +
                    `${mesEnPalabras(anterior)} (${Math.abs(porcentaje)}%).`}
              </p>
            )}
          </Dato>
        )}
      </Interior>
      {aviso}

      {!datos ? null : delMes.length === 0 ? (
        <Vacio>
          {mes === mesDe(hoyISO())
            ? 'Todavía no confirmaste ningún pago este mes.'
            : 'No hubo cobros en ese mes.'}
        </Vacio>
      ) : (
        <PanelDeLista titulo="Quiénes pagaron">
          {delMes.map((c) => (
            <Fila
              key={c.id}
              // La cara y no el chip de fecha: esta lista contesta "¿este me
              // pagó?", y esa pregunta se hace sobre una persona. La fecha
              // baja a la segunda línea, que es donde importa menos.
              avatar={c.alumno}
              foto={c.foto}
              titulo={c.alumno}
              detalle={[fecha(c.fecha), deDonde(c), c.note].filter(Boolean).join(' · ')}
              valor={plata(c.amount)}
              alTocar={c.loAnoteYo ? () => setMirando(c) : undefined}
            >
              {/* Que el comprobante no esté no es lo mismo que no haberlo
                  mandado. A los 6 meses se borra solo. */}
              {c.comprobante_borrado && (
                <p className="text-xs text-tenue">
                  El comprobante se borró por antigüedad.
                </p>
              )}
            </Fila>
          ))}
        </PanelDeLista>
      )}

      {mirando && (
        <Hoja titulo={mirando.alumno} alCerrar={() => setMirando(null)}>
          <PagoAnotado pago={mirando} alBorrar={alBorrar} alCerrar={() => setMirando(null)} />
        </Hoja>
      )}
    </>
  );
}

// ----------------------------------------------------------------------------
// Un pago que anotó el profe, para borrarlo si se equivocó. Pregunta antes, y dice qué
// pasa: el alumno vuelve a deber.
// ----------------------------------------------------------------------------
function PagoAnotado({
  pago,
  alBorrar,
  alCerrar,
}: {
  pago: Cobro;
  alBorrar: () => void;
  alCerrar: () => void;
}) {
  const [preguntando, setPreguntando] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function borrar() {
    setBorrando(true);
    setError(null);
    try {
      await borrarPagoAnotado(pago.id);
      alCerrar();
      alBorrar();
    } catch (e) {
      setError((e as Error).message);
      setBorrando(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Dato
        valor={plata(pago.amount)}
        al={`${pago.metodo === 'cash' ? 'en efectivo' : 'por transferencia'}, el ${fecha(pago.fecha)}`}
      />
      {error && <Aviso>{error}</Aviso>}
      {preguntando ? (
        <>
          <p className="leading-snug text-tinta">
            Si lo borrás, {plata(pago.amount)} dejan de contar como cobrados y lo que cubrían se
            vuelve a deber.
          </p>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <Boton type="button" disabled={borrando} onClick={borrar}>
              {borrando ? 'Borrando…' : 'Sí, borrarlo'}
            </Boton>
            <BotonSecundario type="button" onClick={() => setPreguntando(false)}>No</BotonSecundario>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm leading-snug text-tenue">Lo anotaste vos con "Me pagó".</p>
          <div className="grid grid-cols-2 gap-2">
            <BotonSecundario type="button" onClick={() => setPreguntando(true)}>
              Borrar este pago
            </BotonSecundario>
            <Boton type="button" onClick={alCerrar}>Cerrar</Boton>
          </div>
        </>
      )}
    </div>
  );
}

// '2026-09' -> '2026-08'
function mesAnterior(period: string): string {
  const [a, m] = period.split('-').map(Number);
  return new Date(Date.UTC(a, m - 2, 1)).toISOString().slice(0, 7);
}
