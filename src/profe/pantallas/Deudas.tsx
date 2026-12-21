// ============================================================================
// Quién te debe — una SECCIÓN de la pantalla de Cobros, no una pantalla.
//
// Es la pregunta que hoy se contesta cruzando una planilla a mano. Acá es una
// consulta sobre la vista student_account.
//
// Un alumno puede deber y a la vez tener un pago declarado esperando: en ese
// caso la deuda no es real, es tuya la tarea de confirmarlo. Por eso se
// muestran las dos cosas juntas y no una sola.
// ============================================================================
import { plata, fecha } from '../datos';
import type { FilaDeuda, CargoVencido } from '../datos';
import {
  Aviso, Vacio, Seccion, Dato, Lista, Fila, Esqueleto, EnEspera,
} from '../../comun/ui';

export default function QuienDebe({
  deudas: datos,
  cargos,
  error,
}: {
  deudas: FilaDeuda[] | null;
  cargos: CargoVencido[] | null;
  error: string | null;
}) {
  // Los cargos de cada uno, del más viejo al más nuevo. Vienen ordenados por
  // vencimiento desde la base, así que el primero con fecha es desde cuándo
  // arrastra.
  const porAlumno = new Map<string, CargoVencido[]>();
  for (const c of cargos ?? []) {
    porAlumno.set(c.student_id, [...(porAlumno.get(c.student_id) ?? []), c]);
  }

  const deudores = datos?.filter((f) => f.saldo > 0) ?? [];
  const alDia = datos?.filter((f) => f.saldo <= 0).length ?? 0;
  // Quienes pagaron de más o por adelantado. Es plata que ya está en tu cuenta
  // y que se va a ir descontando de lo que les toque: conviene saber quiénes
  // son antes de reclamarles algo.
  const conCredito = datos?.filter((f) => f.aFavor > 0) ?? [];
  const totalCredito = conCredito.reduce((s, f) => s + f.aFavor, 0);
  const total = deudores.reduce((s, f) => s + f.saldo, 0);
  const porConfirmar = deudores.reduce((s, f) => s + f.pendiente, 0);
  const cuantosEsperan = deudores.filter((f) => f.pendiente > 0).length;

  return (
    <>
      {error && <Aviso>{error}</Aviso>}
      {!datos && !error && <Esqueleto />}

      {datos && deudores.length === 0 && (
        <Vacio>No te debe nadie.{alDia > 0 && ` ${alDia} alumnos al día.`}</Vacio>
      )}

      {deudores.length > 0 && (
        <>
          <div className="mb-4">
            <Dato
              valor={plata(total)}
              al={`${deudores.length} ${deudores.length === 1 ? 'alumno debe' : 'alumnos deben'}${alDia > 0 ? ` · ${alDia} al día` : ''}`}
              tono="alerta"
            />
          </div>

          {/* ESTO NO ES UNA ACLARACIÓN, ES UNA TAREA.
              
              Era una línea de 14px colgada abajo del número, del mismo tamaño
              que cualquier nota al pie. Y dice algo que le cambia el sentido a
              la cifra grande de arriba: parte de esa deuda no es deuda, es
              plata que ya está y que falta que el profesor dé por buena.
              
              Mismo bloque que ve el alumno de su lado, a propósito. Es el
              mismo hecho mirado desde las dos puntas: él espera que vos
              confirmes, vos tenés que confirmar. */}
          {porConfirmar > 0 && (
            <div className="mb-4">
              <EnEspera titulo={`${plata(porConfirmar)} esperando que los confirmes`}>
                {cuantosEsperan === 1
                  ? 'De un alumno. Hasta que lo confirmes, esa plata sigue contando como deuda acá arriba.'
                  : `De ${cuantosEsperan} alumnos. Hasta que los confirmes, esa plata sigue contando como deuda acá arriba.`}
              </EnEspera>
            </div>
          )}

          <Lista>
            {[...deudores]
              .sort((a, b) => b.saldo - a.saldo)
              .map((f) => (
                <Fila
                  key={f.alumno.id}
                  avatar={f.alumno.full_name}
                  foto={f.alumno.avatar_url}
                  titulo={f.alumno.full_name}
                  detalle={(() => {
                    const suyos = porAlumno.get(f.alumno.id) ?? [];
                    const desde = suyos.find((c) => c.due_date)?.due_date ?? null;
                    return (
                      <>
                        {desde && <span className="block">debe desde el {fecha(desde)}</span>}
                        {f.pendiente > 0 && (
                          <span className="block">
                            declaró {plata(f.pendiente)} · falta que lo confirmes
                          </span>
                        )}
                      </>
                    );
                  })()}
                  valor={<span className="text-alerta">{plata(f.saldo)}</span>}
                >
                  {/* LOS CARGOS, NO SÓLO EL TOTAL.
                      Un total no se puede reclamar: "me debés $36.000" abre una
                      discusión, "te quedaron las cuotas de octubre, noviembre y
                      diciembre" la cierra. Y el profesor necesita ver la forma
                      de la deuda antes de decidir qué hacer — tres meses
                      seguidos es una conversación distinta que un mes suelto.

                      Hasta cuatro. Más que eso convierte una lista de deudores
                      en un expediente, y los cuatro más viejos ya cuentan la
                      historia. */}
                  {(porAlumno.get(f.alumno.id) ?? []).length > 0 && (
                    <ul className="space-y-1">
                      {(porAlumno.get(f.alumno.id) ?? []).slice(0, 4).map((c) => (
                        <li key={c.id} className="flex items-baseline justify-between gap-3 text-sm">
                          <span className="min-w-0 truncate text-tenue">
                            {c.concept}
                            {c.due_date ? ` · venció el ${fecha(c.due_date)}` : ' · sin fecha'}
                          </span>
                          <span className="plata shrink-0 text-tenue">{plata(c.falta)}</span>
                        </li>
                      ))}
                      {(porAlumno.get(f.alumno.id) ?? []).length > 4 && (
                        <li className="text-sm text-tenue">
                          y {(porAlumno.get(f.alumno.id) ?? []).length - 4} más
                        </li>
                      )}
                    </ul>
                  )}
                </Fila>
              ))}
          </Lista>
        </>
      )}

      {/* ----------------------------------------------------- pagado de más
          Va después de los deudores porque no es una tarea: no hay nada que
          hacer con esta plata, se aplica sola a lo que vaya venciendo. Está
          para que no le reclames a alguien que está adelantado. */}
      {conCredito.length > 0 && (
        <>
          <Seccion acotacion={plata(totalCredito)}>Pagaron por adelantado</Seccion>
          <p className="mb-3 text-sm text-tenue">
            Se descuenta solo de lo que les vaya venciendo.
          </p>
          <Lista>
            {[...conCredito]
              .sort((a, b) => b.aFavor - a.aFavor)
              .map((f) => (
                <Fila
                  key={f.alumno.id}
                  avatar={f.alumno.full_name}
                  foto={f.alumno.avatar_url}
                  titulo={f.alumno.full_name}
                  // Verde, igual que en el resto de la app: tener plata a
                  // favor es un estado bueno, no el color de la marca.
                  valor={<span className="text-ok">{plata(f.aFavor)}</span>}
                />
              ))}
          </Lista>
        </>
      )}
    </>
  );
}
