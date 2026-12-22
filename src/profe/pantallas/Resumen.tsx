// ============================================================================
// EL RESUMEN — "¿cómo viene mi negocio?"
//
// Es otra pregunta que "¿quién me debe?", y se hace cada tanto, no todos los
// días. Por eso es una pantalla aparte y no un bloque más arriba de Hoy: Hoy
// es la pantalla del trabajo de la jornada —las clases, lo que hay que
// confirmar— y meterle un panel de indicadores arriba empujaría eso hacia
// abajo para contestar algo que no se pregunta todos los días.
//
// LA MITAD QUE NO EXISTÍA. La plata ya se podía mirar: Cobros tiene tres
// solapas que la cuentan bien. Lo que no estaba en ninguna pantalla es el otro
// costado del negocio —cuántas clases dio, cuánta gente le va, si entra o se
// va alumnado— y es el que explica la plata. Cobrar lo mismo que el mes
// pasado dando seis clases más, o con cuatro alumnos menos, son dos
// situaciones distintas que el total del mes muestra igual.
//
// ACÁ NO HAY COLORES DE ESTADO. Ni rojo, ni ámbar, ni verde. Esos tres
// significan tres cosas precisas en esta app —vencido, esperando, cobrado— y
// gastarlos para decir "este número es lindo" o "este es feo" los volvería
// decorativos justo donde más falta hacen. Un indicador no es una alarma: es
// un dato que el profesor interpreta sabiendo cosas que la app no sabe. Acá
// todo va en tinta, y el único color es el de la marca en las barras.
//
// NINGÚN NÚMERO INVENTADO. Todo sale de la base. Donde no hay datos, dice que
// no los hay en vez de mostrar un cero: un grupo donde nadie marcó asistencia
// no tuvo 0% de presentismo, tuvo asistencia sin registrar.
// ============================================================================
import { useState } from 'react';
import type { Espacio, ResumenDelMes } from '../datos';
import {
  traerResumen, traerPresentismoPorGrupo, traerCobros, traerGrupos,
  plata, mesDe, mesEnPalabras, hoyISO, NOMBRE_MES,
} from '../datos';
import {
  Marco, Dato, Indicador, Medidor, Selector, Barritas,
  Aviso, Esqueleto, useCarga,
} from '../../comun/ui';
import { Panel, Rotulo } from '../../comun/Tarjetas';
import PortadaDelEspacio from './PortadaDelEspacio';

// 'todos' es un período como cualquier otro para el resto de la pantalla.
const TODOS = 'todos';

export default function Resumen({
  espacio,
  alCambiarEspacio,
}: {
  espacio: Espacio;
  alCambiarEspacio?: () => void;
}) {
  const resumen = useCarga(() => traerResumen(espacio.id), [espacio.id]);
  const porGrupo = useCarga(() => traerPresentismoPorGrupo(espacio.id), [espacio.id]);
  const cobros = useCarga(() => traerCobros(espacio.id), [espacio.id]);
  const grupos = useCarga(() => traerGrupos(espacio.id), [espacio.id]);

  const [mes, setMes] = useState<string>(mesDe(hoyISO()));
  const todos = mes === TODOS;

  const error = resumen.error ?? porGrupo.error ?? cobros.error ?? grupos.error;
  const cargando = !resumen.datos || !cobros.datos || !grupos.datos || !porGrupo.datos;

  const meses = [...new Set([
    mesDe(hoyISO()),
    ...(resumen.datos ?? []).map((r) => r.mes),
    ...(cobros.datos ?? []).map((c) => mesDe(c.fecha)),
  ])].sort().reverse();

  const anios = [...new Set(meses.map((m) => m.slice(0, 4)))].sort().reverse();

  // El agregado del período elegido. Casi todo se suma; `activos` no.
  const filas = todos
    ? (resumen.datos ?? [])
    : (resumen.datos ?? []).filter((r) => r.mes === mes);
  const hay = filas.length > 0;
  const sumar = (f: (r: ResumenDelMes) => number) => filas.reduce((s, r) => s + f(r), 0);

  // ACTIVOS NO SE SUMA. Es una foto, no un flujo: sumar los activos de doce
  // meses daría el mismo alumno contado doce veces. Para un período largo, la
  // respuesta correcta es cuántos hay AHORA, que es el valor del mes más
  // reciente que tenga datos.
  const activos = hay
    ? [...filas].sort((a, b) => (a.mes < b.mes ? 1 : -1))[0].activos
    : 0;

  const clasesDictadas = sumar((r) => r.clasesDictadas);
  const clasesCanceladas = sumar((r) => r.clasesCanceladas);
  const presentes = sumar((r) => r.presentes);
  const ausentes = sumar((r) => r.ausentes);
  const altas = sumar((r) => r.altas);
  const bajas = sumar((r) => r.bajas);
  const vencio = sumar((r) => r.vencio);
  // `cubierto`, no `entró`: es cuánto de lo que venció en el período ya está
  // pagado, sin importar en qué mes se pagó. La vista de la 0045 lo llama
  // `entro` y el nombre le quedó corto.
  const cubierto = sumar((r) => r.cubierto);

  // Lo cobrado NO sale de la vista: sale de la misma fuente que usa Cobros,
  // para que los dos números sean el mismo número.
  const cobradoDe = (m: string) =>
    (cobros.datos ?? []).filter((c) => mesDe(c.fecha) === m).reduce((s, c) => s + c.amount, 0);

  const cobrado = todos
    ? (cobros.datos ?? []).reduce((s, c) => s + c.amount, 0)
    : cobradoDe(mes);

  const anterior = todos ? null : mesAnterior(mes);
  const cobradoAnterior = anterior ? cobradoDe(anterior) : 0;
  const hayConQueComparar = !todos && cobradoAnterior > 0;
  const diferencia = cobrado - cobradoAnterior;
  const porcentaje = hayConQueComparar
    ? Math.round((diferencia / cobradoAnterior) * 100)
    : 0;
  // El signo va escrito, aunque la frase ya diga "más" o "menos". Son dos
  // lecturas distintas: la frase se lee, el signo se ve. El profesor que
  // barre la pantalla sin leerla igual se lleva la dirección.
  //
  // El menos es el de verdad (−, U+2212) y no un guión: alineado con los
  // dígitos y del mismo ancho, que es lo que hace que una columna de cifras
  // no quede dentada. Es el mismo que usan las altas y bajas más abajo.
  const signo = diferencia > 0 ? '+' : '−';
  // Una suba del 0,4% redondea a 0 y "+0%" se lee como "no cambió nada",
  // que es justo lo que no pasó.
  const magnitud = Math.abs(porcentaje) === 0 ? '<1%' : `${Math.abs(porcentaje)}%`;

  // La serie: los seis meses hasta el elegido, o los últimos doce si se están
  // mirando todos. Del más viejo al más nuevo, que es como se lee el tiempo.
  const serie = (todos ? ultimos(meses[0] ?? mesDe(hoyISO()), 12) : ultimos(mes, 6))
    .map((m) => ({ mes: m, total: cobradoDe(m) }));

  const tasa = vencio > 0 ? Math.round((cubierto / vencio) * 100) : null;

  const computadas = presentes + ausentes;
  const presentismo = computadas > 0 ? Math.round((presentes / computadas) * 100) : null;

  const nombreDeGrupo = new Map((grupos.datos ?? []).map((g) => [g.id, g.name]));
  const acumulado = new Map<string, { presentes: number; computadas: number }>();
  for (const g of porGrupo.datos ?? []) {
    if (!todos && g.mes !== mes) continue;
    const previo = acumulado.get(g.grupoId) ?? { presentes: 0, computadas: 0 };
    acumulado.set(g.grupoId, {
      presentes: previo.presentes + g.presentes,
      computadas: previo.computadas + g.computadas,
    });
  }
  const gruposDelPeriodo = [...acumulado.entries()]
    .filter(([, v]) => v.computadas > 0)
    .map(([id, v]) => ({
      id,
      nombre: nombreDeGrupo.get(id) ?? 'Grupo',
      porcentaje: Math.round((v.presentes / v.computadas) * 100),
      presentes: v.presentes,
      computadas: v.computadas,
    }))
    .sort((a, b) => a.porcentaje - b.porcentaje);

  const enPalabras = todos ? 'todos los períodos' : mesEnPalabras(mes);

  return (
    <Marco
      conBarra
      portada={
        <PortadaDelEspacio titulo="Resumen" espacio={espacio} alCambiarEspacio={alCambiarEspacio} />
      }
    >
      {error && <Aviso>{error}</Aviso>}
      {!error && cargando && <Esqueleto filas={5} />}

      {!error && !cargando && (
        <>
          {/* EL AÑO NO SE REPITE EN CADA RENGLÓN.
              Una lista de "noviembre 2026 · diciembre 2026 · enero 2027" hace
              leer el año doce veces para encontrar el único lugar donde
              cambia. Agrupados, el año se dice una vez y es el título del
              grupo, que es justo lo que es. */}
          <Panel>
            <Selector
              value={mes}
              onChange={(e) => setMes(e.target.value)}
              className="mb-4 text-sm"
            >
              <option value={TODOS}>Todos los períodos</option>
              {anios.length > 1
                ? anios.map((a) => (
                    <optgroup key={a} label={a}>
                      {meses.filter((m) => m.startsWith(a)).map((m) => (
                        <option key={m} value={m}>
                          {NOMBRE_MES[Number(m.slice(5, 7)) - 1]}
                        </option>
                      ))}
                    </optgroup>
                  ))
                : meses.map((m) => (
                    <option key={m} value={m}>{mesEnPalabras(m)}</option>
                  ))}
            </Selector>

            {/* ---------------------------------------------------- la plata */}
            <Dato valor={plata(cobrado)} al={`entraron en ${enPalabras}`}>
              {hayConQueComparar && (
                <p className="mt-2 text-sm text-tenue">
                  {diferencia === 0
                    ? `Igual que en ${mesEnPalabras(anterior!)}.`
                    : `${plata(Math.abs(diferencia))} ${diferencia > 0 ? 'más' : 'menos'} que en `
                      + `${mesEnPalabras(anterior!)} (${signo}${magnitud}).`}
                </p>
              )}
            </Dato>

            <Barritas
              datos={serie.map((x) => ({
                clave: x.mes,
                valor: x.total,
                etiqueta: x.mes.slice(5),
                titulo: `${mesEnPalabras(x.mes)}: ${plata(x.total)}`,
              }))}
              elegida={todos ? undefined : mes}
              alElegir={setMes}
            />
          </Panel>

          {/* ------------------------------------------------ tasa de cobro */}
          <Rotulo>Cuánto cobraste de lo que vencía</Rotulo>
          <Panel>
            {tasa === null ? (
              <p className="text-tenue">
                {todos
                  ? 'Todavía no venció ningún cargo.'
                  : `En ${enPalabras} no venció ningún cargo.`}
              </p>
            ) : (
              <>
                <p className="plata text-4xl font-bold leading-none tracking-[-0.035em] text-tinta">{tasa}%</p>
                <div className="mt-2">
                  <Medidor
                    titulo={`${plata(cubierto)} de ${plata(vencio)}`}
                    derecha={vencio > cubierto ? `faltan ${plata(vencio - cubierto)}` : 'todo cobrado'}
                    porcentaje={tasa}
                  />
                </div>
                {/* SON DOS NÚMEROS DISTINTOS Y LA PANTALLA TIENE QUE DECIRLO.
                    Arriba está la plata que ENTRÓ en el mes, sin importar de
                    cuándo era la deuda: un alumno que paga en diciembre lo que
                    debía de octubre suma arriba. Acá está cuánto de lo que
                    VENCÍA en el mes quedó cubierto, lo haya pagado cuando lo
                    haya pagado. Mirados juntos sin esta aclaración parecen una
                    contradicción, y son dos preguntas distintas. */}
                <p className="mt-2 text-sm leading-snug text-tenue">
                  No es lo mismo que lo que entró: eso puede ser de deudas de otros
                  meses. Esto es sólo lo que vencía{todos ? '' : ` en ${enPalabras}`}.
                </p>
              </>
            )}
          </Panel>

          {/* --------------------------------------------------- las clases */}
          <Rotulo>Clases y gente</Rotulo>
          <div className="grid grid-cols-2 gap-3">
            <Indicador
              valor={clasesDictadas}
              al={clasesDictadas === 1 ? 'clase dictada' : 'clases dictadas'}
            />
            <Indicador
              valor={presentismo === null ? '—' : `${presentismo}%`}
              al={presentismo === null ? 'presentismo sin registrar' : 'de presentismo'}
            />
            <Indicador
              valor={activos}
              al={todos
                ? (activos === 1 ? 'alumno activo hoy' : 'alumnos activos hoy')
                : (activos === 1 ? 'alumno activo' : 'alumnos activos')}
            />
            <Indicador
              valor={`+${altas} / −${bajas}`}
              al={todos ? 'altas y bajas en total' : 'altas y bajas del mes'}
            />
          </div>

          {clasesCanceladas > 0 && (
            <p className="mt-3 text-sm text-tenue">
              Y {clasesCanceladas}{' '}
              {clasesCanceladas === 1 ? 'clase cancelada' : 'clases canceladas'}.
            </p>
          )}

          {/* ------------------------------------- presentismo grupo a grupo */}
          <Rotulo>Presentismo por grupo</Rotulo>
          <Panel>
            {gruposDelPeriodo.length === 0 ? (
              <p className="text-tenue">
                {todos
                  ? 'Todavía no marcaste asistencia en ninguna clase.'
                  : `Todavía no marcaste asistencia en ${enPalabras}.`}
              </p>
            ) : (
              <>
                {/* De peor a mejor. El promedio del espacio esconde al grupo que
                    se está vaciando, que es justo el que hay que mirar. */}
                {gruposDelPeriodo.map((g) => (
                  <div key={g.id} className="border-b border-linea py-2 first:pt-0 last:border-0">
                    <Medidor titulo={g.nombre} derecha={`${g.porcentaje}%`} porcentaje={g.porcentaje} />
                    {/* Con las palabras. "13/16" al lado del porcentaje no decía de
                        qué, y sin la cantidad un 100% de una sola clase parece
                        mejor que un 90% de veinte. */}
                    <p className="plata -mt-1 pb-1 text-xs text-tenue">
                      {g.presentes} {g.presentes === 1 ? 'presente' : 'presentes'} de {g.computadas}{' '}
                      {g.computadas === 1 ? 'asistencia tomada' : 'asistencias tomadas'}
                    </p>
                  </div>
                ))}
                <p className="mt-3 text-sm text-tenue">
                  Cuenta sólo las clases donde marcaste asistencia. Los justificados
                  no suman ni restan.
                </p>
              </>
            )}
          </Panel>
        </>
      )}
    </Marco>
  );
}

// El mes anterior a uno dado, en 'YYYY-MM'.
function mesAnterior(mes: string): string {
  const [a, m] = mes.split('-').map(Number);
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`;
}

// Los N meses que terminan en el dado, del más viejo al más nuevo.
function ultimos(mes: string, n: number): string[] {
  const salida = [mes];
  for (let i = 0; i < n - 1; i++) salida.unshift(mesAnterior(salida[0]));
  return salida;
}
