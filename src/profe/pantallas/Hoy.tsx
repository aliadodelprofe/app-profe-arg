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
  Marco, Portada, Aviso, Vacio, Cargando, Seccion, Dato, Celebracion, Destacada, Lista, Fila,
  useCarga, DondeEstoy,
} from '../../comun/ui';

// La que toca ahora: la primera de hoy que todavía no terminó. Un profe con tres
// clases abre la app antes de la tercera, y destacarle la primera sería mostrarle
// algo que ya pasó. Sin duración cargada se cuenta una hora. Si terminaron todas
// queda la última, que es a la que le puede faltar la asistencia.
function laDeAhora(clases: ClaseDelEspacio[]): ClaseDelEspacio | null {
  const f = new Date();
  const ahora = f.getHours() * 60 + f.getMinutes();
  return clases.find((c) => {
    if (!c.start_time) return true;
    const [h, m] = c.start_time.split(':').map(Number);
    return h * 60 + m + (c.duration_min ?? 60) > ahora;
  }) ?? clases[clases.length - 1] ?? null;
}

const lugarYHora = (c: ClaseDelEspacio) =>
  [c.start_time?.slice(0, 5), c.venue].filter(Boolean).join(' · ');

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
  // Una arriba, destacada, y el resto en la lista de abajo.
  const destacada = laDeAhora(deHoy) ?? siguientes[0] ?? null;
  const resto = (deHoy.length > 0 ? deHoy : siguientes).filter((c) => c.id !== destacada?.id);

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
          {!destacada && (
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

          {destacada && (
            <div className="mt-2">
              <Destacada
                etiqueta={destacada.date === hoy ? 'Tu clase de hoy' : 'Tu próxima clase'}
                acotacion={fecha(destacada.date)}
                titulo={destacada.grupo?.name ?? 'Clase'}
                detalle={lugarYHora(destacada) || undefined}
                accion={destacada.date === hoy
                  ? { texto: 'Tomar asistencia', alTocar: () => alTomarAsistencia(destacada) }
                  : undefined}
              />
            </div>
          )}

          {resto.length > 0 && (
            <>
              <Seccion primera>{deHoy.length > 0 ? 'También hoy' : 'Después'}</Seccion>
              <Lista>
                {resto.map((c) => (
                  <Fila
                    key={c.id}
                    titulo={c.grupo?.name ?? 'Clase'}
                    detalle={[c.date === hoy ? null : fecha(c.date), lugarYHora(c)].filter(Boolean).join(' · ')}
                    valor={c.date === hoy ? (
                      <button
                        onClick={() => alTomarAsistencia(c)}
                        className="shrink-0 rounded-full bg-acento-suave px-3.5 py-1.5 text-sm font-semibold text-acento transition active:scale-95"
                      >
                        Asistencia
                      </button>
                    ) : undefined}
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
              <Celebracion titulo="Al día" suave={destacada !== null}>
                Nadie te debe y no hay nada esperando que confirmes.
              </Celebracion>
            </>
          )}
        </>
      )}
    </Marco>
  );
}
