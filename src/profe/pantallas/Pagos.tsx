// ============================================================================
// Para confirmar — una SECCIÓN de la pantalla de Cobros, no una pantalla.
//
// Dejó de ser pantalla propia cuando las tres vistas de plata se juntaron:
// quién debe, qué falta confirmar y qué entró son tres preguntas sobre lo
// mismo, y tenerlas en tres lugares distintos obligaba a recorrer la app para
// entender un solo tema.
//
// Reemplaza al WhatsApp con la captura de pantalla. El alumno declaró una
// transferencia; acá la das por buena con un toque y el estado de cuenta se
// acomoda solo.
//
// Y abajo queda lo cobrado, que antes se perdía: un pago confirmado salía de
// esta lista y no volvía a aparecer en ningún lado.
//
// El monto va escrito en el botón. Es plata: que diga "Confirmar $8.000" y no
// solo "Confirmar" es lo que evita el toque distraído.
// ============================================================================
import { useState } from 'react';
import type { ReactNode } from 'react';
import { confirmarPago, rechazarPago, fecha, diaLocal, plata } from '../datos';
import type { Alumno, FilaDeuda, PagoPorConfirmar, ResultadoConfirmacion } from '../datos';
import { Aviso, Vacio, Dato, Esqueleto, Boton, BotonSecundario, Hoja, Interior } from '../../comun/ui';
import { claseEnlace, IconoComprobante, TarjetaEnPausa, TarjetaPago } from '../../comun/Tarjetas';
import Pausa from './Pausa';

// LAS DOS FECHAS DE UN AVISO, Y CUÁNDO VALE LA PENA MOSTRAR LAS DOS.
//
// Un pago tiene dos fechas que no significan lo mismo y casi siempre son la
// misma:
//
//   · paid_on     — el día que el alumno dice que transfirió. Lo escribe él.
//   · declared_at — el día que tocó el botón en la app. Lo pone la app sola.
//
// Como el campo del formulario viene con hoy puesto, el caso normal es que
// coincidan. Y ahí la lista decía "declaró el 30/10 · transfirió el 30/10":
// el mismo dato dos veces con dos nombres distintos. Eso es peor que no decir
// nada, porque obliga al profesor a buscarle una diferencia que no existe.
//
// La fecha que le sirve es cuándo salió la plata: es la que va a buscar en el
// resumen del banco. La otra solo importa cuando NO coinciden —transfirió el
// viernes y avisó el lunes—, y ahí sí hay algo que entender, así que se
// nombra el hueco en vez de esconderlo.
function cuandoDice(p: { declared_at: string; paid_on: string | null }): string {
  const aviso = diaLocal(p.declared_at);
  if (!p.paid_on) return `avisó el ${fecha(aviso)}`;
  if (p.paid_on === aviso) return `transfirió el ${fecha(p.paid_on)}`;
  return `transfirió el ${fecha(p.paid_on)} · avisó el ${fecha(aviso)}`;
}

export default function ParaConfirmar({
  pagos: datos,
  deudas,
  error,
  aviso,
  alResolver,
}: {
  pagos: PagoPorConfirmar[] | null;
  deudas: FilaDeuda[] | null;
  error: string | null;
  aviso?: ReactNode;         // lo que Cobros tenga para decir, debajo de la hoja
  alResolver: (pagoId?: string) => void;
}) {

  // Lo que ya se resolvió en esta pantalla, para sacarlo de la lista sin
  // tener que volver a preguntarle a la base.
  const [resueltos, setResueltos] = useState<Record<string, string>>({});
  const [trabajando, setTrabajando] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  // De quiénes se confirmó algo recién. Si alguno estaba en pausa y ya no debe nada, se
  // ofrece reanudarlo acá: es el momento en que el profe lo tiene en la cabeza.
  const [confirmados, setConfirmados] = useState<string[]>([]);
  const [reanudando, setReanudando] = useState<Alumno | null>(null);

  async function confirmar(p: PagoPorConfirmar) {
    setTrabajando(p.id);
    setErrorAccion(null);
    try {
      const r: ResultadoConfirmacion = await confirmarPago(p.id);
      setResueltos((m) => ({ ...m, [p.id]: mensaje(r) }));
      setConfirmados((c) => [...c, p.student_id]);
      alResolver(p.id);
    } catch (e) {
      setErrorAccion((e as Error).message);
    }
    setTrabajando(null);
  }

  async function rechazar(p: PagoPorConfirmar) {
    setTrabajando(p.id);
    setErrorAccion(null);
    try {
      await rechazarPago(p.id);
      setResueltos((m) => ({ ...m, [p.id]: 'Rechazado.' }));
      alResolver(p.id);
    } catch (e) {
      setErrorAccion((e as Error).message);
    }
    setTrabajando(null);
  }

  const pendientes = datos?.filter((p) => !resueltos[p.id]) ?? [];

  const enPausa = (deudas ?? []).filter((f) => f.alumno.paused_at && f.alumno.status === 'active');
  const puedenVolver = enPausa.filter((f) => f.saldo <= 0 && confirmados.includes(f.alumno.id));
  const aclaracion = (p: PagoPorConfirmar): string | null => {
    const f = enPausa.find((x) => x.alumno.id === p.student_id);
    if (!f || f.saldo <= 0) return null;
    return p.amount >= f.saldo ? 'Está en pausa. Con este pago queda al día.' : 'Está en pausa.';
  };

  return (
    <>
      <Interior>
        {error && <Aviso>{error}</Aviso>}
        {errorAccion && <div className="mb-4"><Aviso>{errorAccion}</Aviso></div>}
        {!datos && !error && <Esqueleto />}

        {/* Lo que se acaba de resolver, para que quede constancia en pantalla.
            Sin caja: ya está adentro de la hoja. */}
        {Object.entries(resueltos).map(([id, texto]) => (
          <p key={id} className="mb-3 text-sm font-semibold leading-snug text-acento">
            {texto}
          </p>
        ))}

        {datos && pendientes.length === 0 && (
          <Vacio>No hay transferencias esperando. Todo al día.</Vacio>
        )}

        {pendientes.length > 0 && (
          <Dato
            valor={plata(pendientes.reduce((s, p) => s + p.amount, 0))}
            al={pendientes.length === 1
              ? 'en una transferencia que espera tu confirmación'
              : `en ${pendientes.length} transferencias que esperan tu confirmación`}
            tono="espera"
          />
        )}
      </Interior>
      {puedenVolver.length > 0 && (
        <div className="mt-4 flex flex-col gap-3">
          {puedenVolver.map(({ alumno }) => (
            <TarjetaEnPausa
              key={alumno.id} nombre={alumno.full_name} foto={alumno.avatar_url}
              accion={
                <BotonSecundario type="button" onClick={() => setReanudando(alumno)}>
                  Reanudar
                </BotonSecundario>
              }
            >
              Con este pago quedó al día. Sigue en pausa hasta que toques Reanudar.
            </TarjetaEnPausa>
          ))}
        </div>
      )}
      {reanudando && (
        <Hoja titulo={`Reanudar a ${reanudando.full_name}`} alCerrar={() => setReanudando(null)}>
          <Pausa
            alumno={reanudando}
            alTerminar={() => { setReanudando(null); alResolver(); }}
            alCancelar={() => setReanudando(null)}
          />
        </Hoja>
      )}
      {aviso}

      {pendientes.length > 0 && (
        <div className="anim-escalera mt-4 flex flex-col gap-3">
          {pendientes.map((p) => (
            <TarjetaPago
              key={p.id}
              nombre={p.alumno}
              foto={p.foto}
              detalle={cuandoDice(p)}
              monto={plata(p.amount)}
              nota={p.note}
              aclaracion={aclaracion(p)}
              comprobante={p.enlace ? (
                <a href={p.enlace} target="_blank" rel="noreferrer" className={claseEnlace}>
                  <IconoComprobante /> Ver comprobante
                </a>
              ) : p.receipt_url
                ? 'Mandó comprobante, pero no se pudo abrir. Recargá la página.'
                : 'Sin comprobante.'}
              // El monto va escrito en el botón. Es plata: que diga "Confirmar
              // $8.000" y no solo "Confirmar" es lo que evita el toque
              // distraído.
              acciones={
                <>
                  <Boton type="button" onClick={() => confirmar(p)} disabled={trabajando === p.id}>
                    {trabajando === p.id ? 'Confirmando…' : `Confirmar ${plata(p.amount)}`}
                  </Boton>
                  <BotonSecundario type="button" onClick={() => rechazar(p)} disabled={trabajando === p.id}>
                    Rechazar
                  </BotonSecundario>
                </>
              }
            />
          ))}
        </div>
      )}
    </>
  );
}

// El sobrante no se esconde: es plata del alumno que todavía no tiene un cargo
// al que imputarse. Desde la 0021 ya no se pierde de vista — queda como saldo a
// favor y la imputación automática la aplica a lo que vaya venciendo.
function mensaje(r: ResultadoConfirmacion): string {
  if (r.sinImputar > 0) {
    return (r.imputado > 0 ? `Confirmado: se descontaron ${plata(r.imputado)} de lo que debía. ` : 'Confirmado. ')
      + `Le quedan ${plata(r.sinImputar)} a favor, que se descuentan solos de lo próximo.`;
  }
  return `Confirmado: se descontaron ${plata(r.imputado)} de lo que debía.`;
}
