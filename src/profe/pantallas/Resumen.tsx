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
  traerResumen, traerPresentismoPorGrupo, traerPresentismoPorSemana, traerCobros, traerGrupos,
  plata, mesDe, mesEnPalabras, hoyISO, NOMBRE_MES,
} from '../datos';
import { mesCorto } from '../../comun/fechas';
import {
  Marco, Dato, Indicador, Medidor, Barritas,
  Aviso, Esqueleto, useCarga,
} from '../../comun/ui';
import { ElegirPeriodo, Panel, Rotulo, SemanasDelMes } from '../../comun/Tarjetas';
import PortadaDelEspacio from './PortadaDelEspacio';

// UN PERÍODO ES UN TEXTO: '2026-11' es un mes, '2026' un año entero y 'todos',
// todo. Un mes está en el período si empieza con él, y con eso filtra la pantalla
// completa: no hay tres formas de preguntar lo mismo.
const TODOS = 'todos';

// ESCONDIDO DESDE EL 22/12/2026, mientras se decide si sirve. Con `true` vuelve
// entero: el panel, sus datos y la migración 0047 siguen en su lugar.
const MOSTRAR_SEMANAS: boolean = false;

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

  // Va aparte de las otras: si falla, se pierde ese panel y no la pantalla.
  const porSemana = useCarga(
    () => (MOSTRAR_SEMANAS ? traerPresentismoPorSemana(espacio.id) : Promise.resolve([])),
    [espacio.id],
  );

  const esteMes = mesDe(hoyISO());
  const [periodo, setPeriodo] = useState<string>(esteMes);
  const todos = periodo === TODOS;
  const unMes = periodo.length === 7;
  const anio = todos ? TODOS : periodo.slice(0, 4);
  const enPeriodo = (m: string) => todos || m.startsWith(periodo);

  const error = resumen.error ?? porGrupo.error ?? cobros.error ?? grupos.error;
  const cargando = !resumen.datos || !cobros.datos || !grupos.datos || !porGrupo.datos;

  // Hasta este mes. La base ya tiene filas del que viene —las clases se crean con
  // anticipación— y sin el corte, a fines de diciembre aparecía el año siguiente
  // y lo que todavía no venció se contaba como sin cobrar.
  const meses = [...new Set([
    esteMes,
    ...(resumen.datos ?? []).map((r) => r.mes),
    ...(cobros.datos ?? []).map((c) => mesDe(c.fecha)),
  ])].filter((m) => m <= esteMes).sort().reverse();

  const anios = [...new Set(meses.map((m) => m.slice(0, 4)))];

  // El mismo mes en el otro año, si existe: es la comparación que se busca al
  // cambiar de año. Si no, el año entero.
  function elegirAnio(a: string) {
    const mismoMes = `${a}-${periodo.slice(5)}`;
    setPeriodo(unMes && meses.includes(mismoMes) ? mismoMes : a);
  }

  // El agregado del período elegido. Casi todo se suma; `activos` no.
  const filas = (resumen.datos ?? []).filter((r) => r.mes <= esteMes && enPeriodo(r.mes));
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
  const cobradoDe = (p: string) =>
    (cobros.datos ?? [])
      .filter((c) => p === TODOS || mesDe(c.fecha).startsWith(p))
      .reduce((s, c) => s + c.amount, 0);

  const cobrado = cobradoDe(periodo);

  // Sólo un mes contra el anterior. Un año por la mitad contra uno entero siempre
  // daría que viene peor.
  const anterior = unMes ? mesAnterior(periodo) : null;
  const cobradoAnterior = anterior ? cobradoDe(anterior) : 0;
  const hayConQueComparar = cobradoAnterior > 0;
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

  // LAS BARRAS SON LAS DEL AÑO, SE ELIJA EL MES QUE SE ELIJA. Eran las seis que
  // terminaban en el elegido: al tocar noviembre desaparecía diciembre, y no había
  // con qué compararlo ni cómo volver. Ahora filtrar sólo cambia cuál está
  // encendida. Mirando todos los años, hay una barra por año.
  const serie = (todos ? [...anios].reverse() : mesesDe(anio).filter((m) => m <= esteMes))
    .map((p) => ({
      clave: p,
      valor: cobradoDe(p),
      etiqueta: todos ? p : mesCorto(p),
      titulo: `${todos ? p : mesEnPalabras(p)}: ${plata(cobradoDe(p))}`,
    }));

  const tasa = vencio > 0 ? Math.round((cubierto / vencio) * 100) : null;

  const computadas = presentes + ausentes;
  const presentismo = computadas > 0 ? Math.round((presentes / computadas) * 100) : null;

  const nombreDeGrupo = new Map((grupos.datos ?? []).map((g) => [g.id, g.name]));
  const acumulado = new Map<string, { presentes: number; computadas: number }>();
  for (const g of porGrupo.datos ?? []) {
    if (!enPeriodo(g.mes)) continue;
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

  const semanas = ([1, 2, 3, 4] as const).map((n) => {
    const suyas = (porSemana.datos ?? []).filter((x) => x.semana === n && enPeriodo(x.mes));
    const total = suyas.reduce((s, x) => s + x.computadas, 0);
    return total === 0 ? null : Math.round((suyas.reduce((s, x) => s + x.presentes, 0) / total) * 100);
  });

  const enPalabras = todos ? 'todos los años' : unMes ? mesEnPalabras(periodo) : periodo;

  return (
    <Marco
      conBarra
      portada={
        <PortadaDelEspacio titulo="Resumen" espacio={espacio} alCambiarEspacio={alCambiarEspacio} />
      }
    >
      {error && <Aviso>{error}</Aviso>}
      {!error && cargando && <Panel><Esqueleto filas={5} /></Panel>}

      {!error && !cargando && (
        <>
          <ElegirPeriodo
            valor={periodo}
            alElegir={setPeriodo}
            anio={{
              valor: anio,
              alElegir: elegirAnio,
              children: (
                <>
                  {anios.map((a) => <option key={a} value={a}>{a}</option>)}
                  {/* Con un año solo, "todos" sería el mismo. */}
                  {anios.length > 1 && <option value={TODOS}>Todos los años</option>}
                </>
              ),
            }}
          >
            {todos ? null : (
              <>
                <option value={anio}>Todo el año</option>
                {meses.filter((m) => m.startsWith(anio)).map((m) => (
                  <option key={m} value={m}>{NOMBRE_MES[Number(m.slice(5, 7)) - 1]}</option>
                ))}
              </>
            )}
          </ElegirPeriodo>

          <Panel>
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
              datos={serie}
              elegida={unMes ? periodo : undefined}
              // Tocar la encendida la apaga: vuelve al año entero.
              alElegir={(p) => setPeriodo(p === periodo ? anio : p)}
            />
          </Panel>

          {/* ------------------------------------------------ tasa de cobro */}
          <Rotulo>Cuánto cobraste de lo que vencía</Rotulo>
          <Panel>
            {tasa === null ? (
              <p className="text-tenue">
                {todos
                  ? 'Todavía no venció nada.'
                  : `En ${enPalabras} no venció nada.`}
              </p>
            ) : (
              <>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="plata text-4xl font-bold leading-none tracking-[-0.035em] text-tinta">{tasa}%</p>
                  <p className="plata text-sm font-medium text-tenue">
                    {vencio > cubierto ? `faltan ${plata(vencio - cubierto)}` : 'todo cobrado'}
                  </p>
                </div>
                <div className="mt-2">
                  <Medidor
                    // Uno de cada lado: juntos, con los millones de un año entero
                    // no entraban en el celular y se cortaba el segundo.
                    titulo={`${plata(cubierto)} cobrados`}
                    derecha={`de ${plata(vencio)}`}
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
              al={(activos === 1 ? 'alumno activo' : 'alumnos activos')
                + (unMes ? '' : enPeriodo(esteMes) ? ' hoy' : ' al terminar el año')}
            />
            <Indicador
              valor={`+${altas} / −${bajas}`}
              al={todos ? 'altas y bajas en total' : `altas y bajas del ${unMes ? 'mes' : 'año'}`}
            />
          </div>

          {clasesCanceladas > 0 && (
            <p className="mt-3 text-sm text-tenue">
              Y {clasesCanceladas}{' '}
              {clasesCanceladas === 1 ? 'clase cancelada' : 'clases canceladas'}.
            </p>
          )}

          {/* ------------------------------------- en qué semana vienen más */}
          {MOSTRAR_SEMANAS && (
            <>
              <Rotulo>En qué momento del mes vienen</Rotulo>
              <Panel>
                {porSemana.error ? (
                  <p className="text-tenue">No pudimos traer este dato. El resto del resumen está bien.</p>
                ) : !porSemana.datos ? (
                  <p className="text-tenue">Calculando…</p>
                ) : semanas.filter((p) => p !== null).length < 2 ? (
                  <p className="text-tenue">
                    Hace falta asistencia tomada en al menos dos semanas para poder comparar.
                  </p>
                ) : (
                  <>
                    <SemanasDelMes porcentajes={semanas} />
                    <p className="mt-4 text-sm leading-snug text-tenue">
                      De los que tenían clase esos días, cuántos fueron.
                      {unMes && ' Es un mes solo: elegí "Todo el año" para ver si se repite.'}
                    </p>
                  </>
                )}
              </Panel>
            </>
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

// Los doce meses de un año, en orden.
function mesesDe(anio: string): string[] {
  return NOMBRE_MES.map((_, i) => `${anio}-${String(i + 1).padStart(2, '0')}`);
}
