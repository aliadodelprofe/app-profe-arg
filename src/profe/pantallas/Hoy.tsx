// ============================================================================
// Hoy — la pantalla que se abre antes de entrar a dar clase.
//
// No inventa datos: compone los que ya existen y los ordena por URGENCIA, que
// es lo que ninguna otra pantalla hacía. Antes, para saber si tenía algo que
// hacer, el profesor tenía que entrar a tres lugares distintos y acordarse de
// los tres.
//
// El orden no es caprichoso:
//   1. La clase que viene, porque es lo que está por pasar y tiene una acción
//      concreta a un toque (tomar asistencia).
//   2. Lo que espera una decisión suya: transferencias declaradas. Si no las
//      confirma, el estado de cuenta de sus alumnos miente.
//      Y los que estaban en pausa y ya pagaron: si no se avisa acá, nadie los reanuda.
//   3. Lo que debe mirar pero no hoy: las deudas.
//
// Lo que no hay que hacer no se muestra. Una pantalla de inicio que siempre
// tiene seis tarjetas, estén vacías o no, deja de leerse a la semana.
// ============================================================================
import { useState } from 'react';
import {
  traerClasesDelEspacio, traerDeudas, traerPagosPorConfirmar,
  traerGrupos, traerListosParaVolver, dejoLaEscuela, plata, hoyISO, sumarDias,
} from '../datos';
import type { Alumno, Espacio, ClaseDelEspacio } from '../datos';
import {
  Marco, Aviso, Vacio, Cargando, Celebracion, Destacada, AgendaDeHoy, ChipFecha, Lista, Fila,
  BotonSecundario, Hoja, useCarga,
} from '../../comun/ui';
import { Rotulo, TarjetaEnPausa, TarjetaPlata } from '../../comun/Tarjetas';
import type { SolapaDeCobros } from './Cobros';
import Pausa from './Pausa';
import PortadaDelEspacio from './PortadaDelEspacio';

export default function Hoy({
  espacio,
  alVerCobros,
  alTomarAsistencia,
  alCambiarEspacio,
}: {
  espacio: Espacio;
  // Con la solapa: el que toca "Quién te debe" quiere ver eso, y no lo que haya
  // para confirmar.
  alVerCobros: (solapa: SolapaDeCobros) => void;
  alTomarAsistencia: (clase: ClaseDelEspacio) => void;
  alCambiarEspacio?: () => void;
}) {
  const hoy = hoyISO();

  // Dos semanas alcanzan: lo que pasa más allá no es "hoy", y para eso está
  // la pantalla del grupo.
  const clases = useCarga(
    () => traerClasesDelEspacio(espacio.id, hoy, sumarDias(hoy, 14)),
    [espacio.id],
  );
  const deudas = useCarga(() => traerDeudas(espacio.id), [espacio.id]);
  const pagos = useCarga(() => traerPagosPorConfirmar(espacio.id), [espacio.id]);
  // Si falla no se avisa: es un renglón que no aparece, y lo demás anda.
  const listos = useCarga(() => traerListosParaVolver(espacio.id), [espacio.id]);
  const grupos = useCarga(() => traerGrupos(espacio.id), [espacio.id]);
  const [reanudando, setReanudando] = useState<Alumno | null>(null);

  const proximas = (clases.datos ?? []).filter((c) => c.status === 'scheduled');
  const deHoy = proximas.filter((c) => c.date === hoy);
  const siguientes = proximas.filter((c) => c.date > hoy).slice(0, 3);
  // Si hoy no hay ninguna, la próxima arriba y las que siguen en una lista.
  const [proxima, ...despues] = siguientes;
  const hayClase = deHoy.length > 0 || proxima !== undefined;

  const deudores = (deudas.datos ?? []).filter((f) => f.saldo > 0);
  // En pausa, y con lo que avisaron cubren todo lo que deben. Si avisó una parte no: todavía
  // no puede volver, y ya figura entre los que esperan.
  const porVolver = deudores.filter((f) =>
    f.alumno.paused_at && !dejoLaEscuela(f.alumno) && f.pendiente >= f.saldo);
  const totalDeuda = deudores.reduce((s, f) => s + f.saldo, 0);
  const porConfirmar = pagos.datos ?? [];
  const totalPorConfirmar = porConfirmar.reduce((s, p) => s + p.amount, 0);

  // Si no se pudo saber, no se le explica cómo empezar: es peor decírselo al que ya empezó.
  const tieneGrupos = grupos.datos === null || grupos.datos.length > 0;
  const cargando = !clases.datos || !deudas.datos || !pagos.datos
    // Los grupos sólo importan si no hay clases: con clases no se los espera.
    || (!hayClase && !grupos.datos && !grupos.error);
  const error = clases.error ?? deudas.error ?? pagos.error;

  return (
    <Marco
      conBarra
      portada={
        <PortadaDelEspacio titulo="Hoy" espacio={espacio} alCambiarEspacio={alCambiarEspacio} />
      }
    >
      {error && <Aviso>{error}</Aviso>}
      {cargando && !error && <Cargando>Buscando…</Cargando>}

      {!cargando && !error && (
        <>
          {/* ------------------------------------------------- la clase que viene */}
          {!hayClase && (
            <Vacio
              // Los pasos son para el que recién empieza. Al que ya tiene grupos y está de
              // vacaciones, "Creá un grupo" le hablaba como si no hubiera hecho nada.
              pasos={tieneGrupos ? undefined : [
                ['Creá un grupo', 'Con su día y su hora.'],
                ['Las clases aparecen solas', 'Hasta fin del mes que viene.'],
                ['Anotá a tus alumnos', 'Los cobros se crean solos.'],
              ]}
            >
              {tieneGrupos
                ? 'No tenés clases en las próximas dos semanas. Si das fechas sueltas, cargalas desde el grupo.'
                : 'Todavía no tenés clases.'}
            </Vacio>
          )}

          {deHoy.length > 0 && (
            <AgendaDeHoy
              clases={deHoy}
              tarjeta={(c) => ({
                iso: c.date,
                titulo: c.grupo?.name ?? 'Clase',
                hora: c.start_time?.slice(0, 5),
                detalle: c.venue,
                accion: { texto: 'Tomar asistencia', alTocar: () => alTomarAsistencia(c) },
              })}
            />
          )}

          {/* Las que siguen van en la misma tarjeta: son la continuación. */}
          {deHoy.length === 0 && proxima && (
            <Destacada
              etiqueta="Tu próxima clase"
              iso={proxima.date}
              titulo={proxima.grupo?.name ?? 'Clase'}
              hora={proxima.start_time?.slice(0, 5)}
              detalle={proxima.venue}
              abajo={despues.length > 0 && (
                <>
                  <p className="px-5 pt-4 text-sm font-semibold text-acento">Después</p>
                  <Lista enHoja>
                    {despues.map((c) => (
                      <Fila
                        key={c.id}
                        principal={<ChipFecha iso={c.date} />}
                        titulo={c.grupo?.name ?? 'Clase'}
                        detalle={c.venue}
                        valor={c.start_time?.slice(0, 5)}
                      />
                    ))}
                  </Lista>
                </>
              )}
            />
          )}

          {/* ------------------------------------------------ lo que espera decisión */}
          {porConfirmar.length > 0 && (
            <>
              {/* Los dos títulos se llaman como las pestañas de Cobros a las que llevan. */}
              <Rotulo>A confirmar</Rotulo>
              <TarjetaPlata
                valor={plata(totalPorConfirmar)}
                al={porConfirmar.length === 1
                  ? 'en una transferencia'
                  : `en ${porConfirmar.length} transferencias`}
                // Ambar, no verde. Esta plata NO entro todavia: el alumno
                // aviso y falta que el profe la confirme. En verde se leia
                // igual que lo cobrado, que es justo lo que no es.
                tono="espera"
                gente={porConfirmar.map((p) => ({
                  id: p.id, nombre: p.alumno, foto: p.foto, valor: plata(p.amount),
                }))}
                alTocar={() => alVerCobros('confirmar')}
              />
            </>
          )}

          {/* En dos tiempos, porque la plata entra cuando el profe la confirma: primero
              "avisó y con eso queda al día", y recién confirmado, el botón de reanudar. */}
          {(porVolver.length > 0 || (listos.datos ?? []).length > 0) && (
            <>
              <Rotulo>En pausa</Rotulo>
              <div className="flex flex-col gap-3">
                {(listos.datos ?? []).map((a) => (
                  <TarjetaEnPausa
                    key={a.id} nombre={a.full_name} foto={a.avatar_url}
                    accion={
                      <BotonSecundario type="button" onClick={() => setReanudando(a)}>
                        Reanudar
                      </BotonSecundario>
                    }
                  >
                    Ya está al día. Puede volver cuando quieras.
                  </TarjetaEnPausa>
                ))}
                {porVolver.map((f) => (
                  <TarjetaEnPausa
                    key={f.alumno.id} nombre={f.alumno.full_name} foto={f.alumno.avatar_url}
                    accion={
                      <BotonSecundario type="button" onClick={() => alVerCobros('confirmar')}>
                        Ver el pago
                      </BotonSecundario>
                    }
                  >
                    Avisó que te pagó {plata(f.pendiente)} y con eso queda al día. Cuando lo
                    confirmes, ya puede volver.
                  </TarjetaEnPausa>
                ))}
              </div>
            </>
          )}

          {/* ------------------------------------------------------------ la deuda */}
          {deudores.length > 0 && (
            <>
              <Rotulo>Te deben</Rotulo>
              <TarjetaPlata
                valor={plata(totalDeuda)}
                al={deudores.length === 1 ? 'un alumno' : `entre ${deudores.length} alumnos`}
                tono="alerta"
                // Los que más deben primero: es el orden en que se reclama, y el
                // mismo que tiene la lista de Cobros.
                gente={[...deudores].sort((a, b) => b.saldo - a.saldo).map((f) => ({
                  id: f.alumno.id,
                  nombre: f.alumno.full_name,
                  foto: f.alumno.avatar_url,
                  valor: plata(f.saldo),
                }))}
                alTocar={() => alVerCobros('deben')}
              />
            </>
          )}

          {/* Sin ningún grupo no: "Nadie te debe" no le dice nada al que recién empieza, y le
              saca lugar a los pasos. */}
          {tieneGrupos && porConfirmar.length === 0 && deudores.length === 0 && (
            <>
              <Rotulo>Cobros</Rotulo>
              <Celebracion titulo="Todo al día">
                Nadie te debe y no tenés pagos para confirmar.
              </Celebracion>
            </>
          )}
        </>
      )}

      {reanudando && (
        <Hoja titulo={`Reanudar a ${reanudando.full_name}`} alCerrar={() => setReanudando(null)}>
          <Pausa
            alumno={reanudando}
            alTerminar={() => { setReanudando(null); listos.recargar(); deudas.recargar(); }}
            alCancelar={() => setReanudando(null)}
          />
        </Hoja>
      )}
    </Marco>
  );
}
