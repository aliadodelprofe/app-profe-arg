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
//   3. Lo que debe mirar pero no hoy: las deudas.
//
// Lo que no hay que hacer no se muestra. Una pantalla de inicio que siempre
// tiene seis tarjetas, estén vacías o no, deja de leerse a la semana.
// ============================================================================
import {
  traerClasesDelEspacio, traerDeudas, traerPagosPorConfirmar,
  fecha, plata, hoyISO, sumarDias,
} from '../datos';
import type { Espacio, ClaseDelEspacio } from '../datos';
import {
  Marco, Portada, Aviso, Vacio, Cargando, Seccion, Dato, Celebracion, Destacada, AgendaDeHoy, Lista, Fila,
  useCarga, DondeEstoy,
} from '../../comun/ui';

export default function Hoy({
  espacio,
  alVerCobros,
  alTomarAsistencia,
  alCambiarEspacio,
}: {
  espacio: Espacio;
  alVerCobros: () => void;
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

  const proximas = (clases.datos ?? []).filter((c) => c.status === 'scheduled');
  const deHoy = proximas.filter((c) => c.date === hoy);
  const siguientes = proximas.filter((c) => c.date > hoy).slice(0, 3);
  // Si hoy no hay ninguna, la próxima arriba y las que siguen en una lista.
  const [proxima, ...despues] = siguientes;
  const hayClase = deHoy.length > 0 || proxima !== undefined;

  const deudores = (deudas.datos ?? []).filter((f) => f.saldo > 0);
  const totalDeuda = deudores.reduce((s, f) => s + f.saldo, 0);
  const porConfirmar = pagos.datos ?? [];
  const totalPorConfirmar = porConfirmar.reduce((s, p) => s + p.amount, 0);

  const cargando = !clases.datos || !deudas.datos || !pagos.datos;
  const error = clases.error ?? deudas.error ?? pagos.error;

  // La bajada de la portada es el nombre del espacio, así que es también la
  // salida. Se toca el nombre y no el título: "Hoy" no lleva a ningún lado,
  // el espacio sí.
  return (
    <Marco
      conBarra
      portada={
        <Portada
          titulo="Hoy"
          bajada={
            <DondeEstoy nombre={espacio.name} alTocar={alCambiarEspacio} margen={false} />
          }
        />
      }
    >
      {error && <div className="mt-4"><Aviso>{error}</Aviso></div>}
      {cargando && !error && <div className="mt-4"><Cargando>Buscando…</Cargando></div>}

      {!cargando && !error && (
        <>
          {/* ------------------------------------------------- la clase que viene */}
          {!hayClase && (
            <Vacio
              pasos={[
                ['Creá un grupo', 'Con su día y su hora.'],
                ['Las clases aparecen solas', 'Hasta fin del mes que viene.'],
                ['Anotá a tus alumnos', 'Los cobros se generan con eso.'],
              ]}
            >
              No hay clases cargadas en los próximos quince días.
            </Vacio>
          )}

          {deHoy.length > 0 && (
            <div className="mt-2">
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
            </div>
          )}

          {deHoy.length === 0 && proxima && (
            <div className="mt-2">
              <Destacada
                etiqueta="Tu próxima clase"
                iso={proxima.date}
                titulo={proxima.grupo?.name ?? 'Clase'}
                hora={proxima.start_time?.slice(0, 5)}
                detalle={proxima.venue}
              />
            </div>
          )}

          {deHoy.length === 0 && despues.length > 0 && (
            <>
              <Seccion primera>Después</Seccion>
              <Lista>
                {despues.map((c) => (
                  <Fila
                    key={c.id}
                    titulo={c.grupo?.name ?? 'Clase'}
                    detalle={[fecha(c.date), c.start_time?.slice(0, 5), c.venue].filter(Boolean).join(' · ')}
                  />
                ))}
              </Lista>
            </>
          )}

          {/* ------------------------------------------------ lo que espera decisión */}
          {porConfirmar.length > 0 && (
            <>
              <Seccion>Te están esperando</Seccion>
              <Dato
                valor={plata(totalPorConfirmar)}
                al={`${porConfirmar.length} ${porConfirmar.length === 1 ? 'transferencia declarada' : 'transferencias declaradas'}`}
                // Ambar, no verde. Esta plata NO entro todavia: el alumno
                // aviso y falta que el profe la confirme. En verde se leia
                // igual que lo cobrado, que es justo lo que no es.
                tono="espera"
                alTocar={alVerCobros}
              />
            </>
          )}

          {/* ------------------------------------------------------------ la deuda */}
          {deudores.length > 0 && (
            <>
              <Seccion>Quién te debe</Seccion>
              <Dato
                valor={plata(totalDeuda)}
                al={`${deudores.length} ${deudores.length === 1 ? 'alumno' : 'alumnos'}`}
                tono="alerta"
                alTocar={alVerCobros}
              />
            </>
          )}

          {porConfirmar.length === 0 && deudores.length === 0 && (
            <>
              <Seccion>La plata</Seccion>
              <Celebracion titulo="Al día" suave={hayClase}>
                Nadie te debe y no hay nada esperando que confirmes.
              </Celebracion>
            </>
          )}
        </>
      )}
    </Marco>
  );
}
