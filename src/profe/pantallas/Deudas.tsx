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
import { useState } from 'react';
import type { ReactNode } from 'react';
import { dejoLaEscuela, hoyISO, plata, fecha } from '../datos';
import type { FilaDeuda, CargoVencido } from '../datos';
import {
  Avatar,
  Aviso, Boton, BotonSecundario, Vacio, Dato, Lista, Fila, Esqueleto, EnEspera, Hoja, Interior, Medidor,
} from '../../comun/ui';
import MePago from './MePago';
import Pausa from './Pausa';
import { PanelDeLista, Rotulo } from '../../comun/Tarjetas';
import { vencidas } from '../../comun/palabras';

// EL VENCIMIENTO SE DICE UNA SOLA VEZ.
//
// Un cargo por clase se llama "Clase 08/09/2026" y vence el 08/09/2026, así
// que escribir las dos cosas da "Clase 08/09/2026 · venció el 08/09/2026": la
// misma fecha dos veces en el mismo renglón. Donde el nombre ya la trae, no se
// repite; donde no —"Cuota septiembre", que vence el 10— el vencimiento sí
// agrega y se escribe.
function cuandoVence(c: CargoVencido): string | null {
  if (!c.due_date) return 'sin fecha';
  const dia = fecha(c.due_date);
  return c.concept.includes(dia) ? null : `venció el ${dia}`;
}

// En la lista, sin el año si es este: "desde el 09/11/2026" no entraba en un renglón
// del celular. Si es de otro año se escribe, que ahí es justo lo que importa.
const diaCorto = (dia: string): string =>
  dia.slice(0, 4) === hoyISO().slice(0, 4) ? fecha(dia).slice(0, 5) : fecha(dia);

export default function QuienDebe({
  deudas: datos,
  cargos,
  error,
  aviso,
  alAnotar,
}: {
  deudas: FilaDeuda[] | null;
  cargos: CargoVencido[] | null;
  error: string | null;
  aviso?: ReactNode;         // lo que Cobros tenga para decir, debajo de la hoja
  alAnotar: () => void;
}) {
  // Los cargos de cada uno, del más viejo al más nuevo. Vienen ordenados por
  // vencimiento desde la base, así que el primero con fecha es desde cuándo
  // arrastra.
  const porAlumno = new Map<string, CargoVencido[]>();
  for (const c of cargos ?? []) {
    porAlumno.set(c.student_id, [...(porAlumno.get(c.student_id) ?? []), c]);
  }

  // EL DETALLE NO VA EN LA LISTA, VA ADENTRO.
  //
  // Con los cargos colgando de cada renglón, la lista dejaba de ser una lista:
  // doce deudores con tres cargos cada uno son cincuenta renglones donde antes
  // había doce, y la pregunta que trae al profesor acá —"¿a quién le reclamo
  // primero?"— se contesta comparando totales, no leyendo cuotas. El detalle
  // es la segunda pregunta, la de "¿y esto de dónde viene?", y se hace de a un
  // alumno por vez.
  const [mirando, setMirando] = useState<FilaDeuda | null>(null);
  const [anotando, setAnotando] = useState(false);
  const [pausando, setPausando] = useState(false);
  const cerrar = () => { setMirando(null); setAnotando(false); setPausando(false); };
  const cargosDe = (f: FilaDeuda) => porAlumno.get(f.alumno.id) ?? [];

  const deudores = datos?.filter((f) => f.saldo > 0) ?? [];
  // Los que se fueron se muestran si deben, pero no cuentan entre los que están al día:
  // con ellos adentro, el dibujo mejoraba cada vez que alguien dejaba la escuela.
  const alDia = datos?.filter((f) => f.saldo <= 0 && !dejoLaEscuela(f.alumno)).length ?? 0;
  const deLaEscuela = alDia + deudores.filter((f) => !dejoLaEscuela(f.alumno)).length;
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
      <Interior>
        {error && <Aviso>{error}</Aviso>}
        {!datos && !error && <Esqueleto />}

        {datos && deudores.length === 0 && (
          <Vacio>No te debe nadie.{alDia > 0 && ` ${alDia} alumnos al día.`}</Vacio>
        )}

        {deudores.length > 0 && (
          <>
            <Dato
              valor={plata(total)}
              al={deudores.length === 1 ? 'te debe un alumno' : `te deben ${deudores.length} alumnos`}
              tono="alerta"
            />
            {/* Cuántos están al día, dibujado. La cifra roja sola hace pensar que
                todo está mal, y casi siempre son dos o tres de veinte. */}
            {alDia > 0 && (
              <div className="mt-3">
                <Medidor
                  titulo="Al día"
                  derecha={`${alDia} de ${deLaEscuela}`}
                  porcentaje={Math.round((alDia / deLaEscuela) * 100)}
                />
              </div>
            )}
          </>
        )}
      </Interior>
      {aviso}

      {deudores.length > 0 && (
        <>
          {/* ESTO NO ES UNA ACLARACIÓN, ES UNA TAREA.
              
              Era una línea de 14px colgada abajo del número, del mismo tamaño
              que cualquier nota al pie. Y dice algo que le cambia el sentido a
              la cifra grande de arriba: parte de esa deuda no es deuda, es
              plata que ya está y que falta que el profesor dé por buena.
              
              Mismo bloque que ve el alumno de su lado, a propósito. Es el
              mismo hecho mirado desde las dos puntas: él espera que vos
              confirmes, vos tenés que confirmar. */}
          {porConfirmar > 0 && (
            <div className="mt-4">
              <EnEspera titulo={`${plata(porConfirmar)} esperando que los confirmes`}>
                {cuantosEsperan === 1
                  ? 'De un alumno. Hasta que lo confirmes, esa plata sigue contando como deuda acá arriba.'
                  : `De ${cuantosEsperan} alumnos. Hasta que los confirmes, esa plata sigue contando como deuda acá arriba.`}
              </EnEspera>
            </div>
          )}

          <PanelDeLista titulo="Quiénes">
            {[...deudores]
              .sort((a, b) => b.saldo - a.saldo)
              .map((f) => (
                <Fila
                  key={f.alumno.id}
                  avatar={f.alumno.full_name}
                  foto={f.alumno.avatar_url}
                  titulo={f.alumno.full_name}
                  alTocar={() => setMirando(f)}
                  detalle={(() => {
                    const desde = cargosDe(f).find((c) => c.due_date)?.due_date ?? null;
                    return (
                      <>
                        {/* Cortos los dos: en el celular la fila corta al segundo
                            renglón, y lo que se perdía era que ya avisó. */}
                        {dejoLaEscuela(f.alumno) && <span className="block">dejó la escuela</span>}
                        {f.alumno.paused_at && <span className="block">en pausa</span>}
                        {desde && <span className="block">desde el {diaCorto(desde)}</span>}
                        {f.pendiente > 0 && (
                          <span className="block">
                            avisó {plata(f.pendiente)}
                          </span>
                        )}
                      </>
                    );
                  })()}
                  valor={<span className="text-alerta">{plata(f.saldo)}</span>}
                />
              ))}
          </PanelDeLista>
        </>
      )}

      {/* ----------------------------------------------------- pagado de más
          Va después de los deudores porque no es una tarea: no hay nada que
          hacer con esta plata, se aplica sola a lo que vaya venciendo. Está
          para que no le reclames a alguien que está adelantado. */}
      {conCredito.length > 0 && (
        <>
          <Rotulo acotacion={plata(totalCredito)}>Pagaron por adelantado</Rotulo>
          <p className="-mt-1.5 mb-3 text-sm text-tenue">
            Se descuenta solo de lo que les vaya venciendo.
          </p>
          <Lista enPanel>
            {[...conCredito]
              .sort((a, b) => b.aFavor - a.aFavor)
              .map((f) => (
                <Fila
                  key={f.alumno.id}
                  avatar={f.alumno.full_name}
                  foto={f.alumno.avatar_url}
                  titulo={f.alumno.full_name}
                  // Al que se fue no le vence nada más: esa plata hay que devolverla, o
                  // arreglarlo entre ellos.
                  detalle={dejoLaEscuela(f.alumno) ? 'dejó la escuela: no hay de qué descontarlo' : null}
                  // Verde, igual que en el resto de la app: tener plata a
                  // favor es un estado bueno, no el color de la marca.
                  valor={<span className="text-ok">{plata(f.aFavor)}</span>}
                />
              ))}
          </Lista>
        </>
      )}

      {/* EL DETALLE DE UNO.
          Los cargos del más viejo al más nuevo, que es el orden en que se
          entiende una deuda: no "cuánto", sino "desde cuándo y qué se fue
          acumulando". Tres cuotas seguidas es una conversación distinta que
          una suelta, y eso se ve en la forma de la lista antes que en la
          suma. */}
      {mirando && anotando && (
        <Hoja titulo={`Me pagó ${mirando.alumno.full_name}`} alCerrar={cerrar}>
          <MePago alumnoId={mirando.alumno.id} alAnotar={alAnotar} alCerrar={cerrar} />
        </Hoja>
      )}

      {mirando && pausando && (
        <Hoja
          titulo={`${mirando.alumno.paused_at ? 'Reanudar' : 'Pausar'} a ${mirando.alumno.full_name}`}
          alCerrar={cerrar}
        >
          <Pausa
            alumno={mirando.alumno}
            alTerminar={() => { cerrar(); alAnotar(); }}
            alCancelar={() => setPausando(false)}
          />
        </Hoja>
      )}

      {mirando && !anotando && !pausando && (
        <Hoja titulo={mirando.alumno.full_name} alCerrar={cerrar}>
          <div>
            <div className="flex items-center gap-4">
              <Avatar nombre={mirando.alumno.full_name} foto={mirando.alumno.avatar_url} tam="medio" />
              <div className="min-w-0">
                <p className="plata text-3xl font-bold leading-none tracking-[-0.03em] text-alerta">
                  {plata(mirando.saldo)}
                </p>
                {cargosDe(mirando).length > 0 && (
                  <p className="mt-1.5 text-sm leading-snug text-tenue">
                    {vencidas(cargosDe(mirando).map((c) => c.concept), 'cobro')}
                    {dejoLaEscuela(mirando.alumno) && ' · dejó la escuela'}
                    {mirando.alumno.paused_at && ' · en pausa'}
                  </p>
                )}
              </div>
            </div>

            {mirando.pendiente > 0 && (
              <div className="mt-4">
                <EnEspera titulo={`Avisó ${plata(mirando.pendiente)}`}>
                  Hasta que lo confirmes sigue contando como deuda.
                </EnEspera>
              </div>
            )}

            {cargosDe(mirando).length > 0 && (
              <ul className="mt-5 divide-y divide-linea overflow-hidden rounded-2xl border border-linea">
                {cargosDe(mirando).map((c) => {
                  const vence = cuandoVence(c);
                  return (
                    <li key={c.id} className="flex items-center justify-between gap-4 px-4 py-3">
                      <span className="min-w-0">
                        <span className="block font-medium leading-snug text-tinta">{c.concept}</span>
                        {vence && <span className="mt-0.5 block text-sm leading-snug text-tenue">{vence}</span>}
                        {c.falta < c.amount && (
                          <span className="plata mt-0.5 block text-sm leading-snug text-tenue">
                            pagó {plata(c.amount - c.falta)} de {plata(c.amount)}
                          </span>
                        )}
                      </span>
                      <span className="plata shrink-0 font-semibold text-tinta">{plata(c.falta)}</span>
                    </li>
                  );
                })}
              </ul>
            )}

            {cargosDe(mirando).length === 0 && (
              <p className="mt-5 text-sm text-tenue">
                No encontramos de qué es esta deuda. Puede venir de un arreglo
                viejo.
              </p>
            )}

            <div className="mt-5 grid">
              <Boton type="button" onClick={() => setAnotando(true)}>Me pagó</Boton>
              <p className="mt-2 text-center text-sm leading-snug text-tenue">
                Para efectivo, o si no usa la app.
              </p>
            </div>

            {/* La otra salida de esta conversación: que no venga hasta ponerse al día. */}
            {!dejoLaEscuela(mirando.alumno) && (
              <div className="mt-5 grid">
                <BotonSecundario type="button" onClick={() => setPausando(true)}>
                  {mirando.alumno.paused_at ? 'Reanudar' : 'Pausar hasta que se ponga al día'}
                </BotonSecundario>
              </div>
            )}
          </div>
        </Hoja>
      )}
    </>
  );
}
