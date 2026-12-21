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
// NINGÚN NÚMERO INVENTADO. Todo sale de la base: `sessions`, `attendance`,
// `enrollments` y `charges`. Donde no hay datos, dice que no los hay en vez de
// mostrar un cero: un grupo donde nadie marcó asistencia no tuvo 0% de
// presentismo, tuvo asistencia sin registrar, y son cosas distintas.
// ============================================================================
import { useState } from 'react';
import type { Espacio } from '../datos';
import {
  traerResumen, traerPresentismoPorGrupo, traerCobros, traerGrupos,
  plata, mesDe, mesEnPalabras, hoyISO,
} from '../datos';
import {
  Marco, Titulo, Seccion, Dato, Indicador, Medidor, Selector,
  Aviso, Esqueleto, Vacio, useCarga,
} from '../../comun/ui';

export default function Resumen({ espacio }: { espacio: Espacio }) {
  const resumen = useCarga(() => traerResumen(espacio.id), [espacio.id]);
  const porGrupo = useCarga(() => traerPresentismoPorGrupo(espacio.id), [espacio.id]);
  const cobros = useCarga(() => traerCobros(espacio.id), [espacio.id]);
  const grupos = useCarga(() => traerGrupos(espacio.id), [espacio.id]);

  const [mes, setMes] = useState(mesDe(hoyISO()));

  const error = resumen.error ?? porGrupo.error ?? cobros.error ?? grupos.error;
  const cargando = !resumen.datos || !cobros.datos || !grupos.datos || !porGrupo.datos;

  // Los meses que existen, más el actual aunque esté vacío. Mismo criterio que
  // Cobrado: si arrancó el mes y no pasó nada todavía, la respuesta correcta
  // es un mes en cero y no un mes que falta.
  const meses = [...new Set([
    mesDe(hoyISO()),
    ...(resumen.datos ?? []).map((r) => r.mes),
    ...(cobros.datos ?? []).map((c) => mesDe(c.fecha)),
  ])].sort().reverse();

  const delMes = (resumen.datos ?? []).find((r) => r.mes === mes) ?? null;

  // Lo cobrado NO sale de la vista: sale de la misma fuente que usa Cobros,
  // para que los dos números sean el mismo número.
  const cobradoDe = (m: string) =>
    (cobros.datos ?? []).filter((c) => mesDe(c.fecha) === m).reduce((s, c) => s + c.amount, 0);

  const cobrado = cobradoDe(mes);
  const anterior = mesAnterior(mes);
  const cobradoAnterior = cobradoDe(anterior);
  const hayConQueComparar = cobradoAnterior > 0;
  const diferencia = cobrado - cobradoAnterior;

  // Los últimos seis meses hasta el elegido, del más viejo al más nuevo: es
  // como se lee el tiempo.
  const serie = ultimosSeis(mes).map((m) => ({ mes: m, total: cobradoDe(m) }));
  const techo = Math.max(...serie.map((s) => s.total), 1);

  const tasa = delMes && delMes.vencio > 0
    ? Math.round((delMes.entro / delMes.vencio) * 100)
    : null;

  const computadas = delMes ? delMes.presentes + delMes.ausentes : 0;
  const presentismo = computadas > 0
    ? Math.round(((delMes?.presentes ?? 0) / computadas) * 100)
    : null;

  const nombreDeGrupo = new Map((grupos.datos ?? []).map((g) => [g.id, g.name]));
  const gruposDelMes = (porGrupo.datos ?? [])
    .filter((g) => g.mes === mes && g.computadas > 0)
    .map((g) => ({
      id: g.grupoId,
      nombre: nombreDeGrupo.get(g.grupoId) ?? 'Grupo',
      porcentaje: Math.round((g.presentes / g.computadas) * 100),
      presentes: g.presentes,
      computadas: g.computadas,
    }))
    .sort((a, b) => a.porcentaje - b.porcentaje);

  return (
    <Marco conBarra>
      <Titulo>Resumen</Titulo>
      <p className="mb-4 text-sm text-tenue">{espacio.name}</p>

      {error && <Aviso>{error}</Aviso>}
      {!error && cargando && <Esqueleto filas={5} />}

      {!error && !cargando && (
        <>
          {meses.length > 1 && (
            <Selector
              value={mes}
              onChange={(e) => setMes(e.target.value)}
              className="mb-3 text-sm"
            >
              {meses.map((m) => (
                <option key={m} value={m}>{mesEnPalabras(m)}</option>
              ))}
            </Selector>
          )}

          {/* ---------------------------------------------------- la plata */}
          <Dato
            valor={plata(cobrado)}
            al={`entraron en ${mesEnPalabras(mes)}`}
            tono={cobrado > 0 ? 'ok' : 'normal'}
          >
            {hayConQueComparar && (
              <p className="mt-2 text-sm text-tenue">
                {diferencia === 0
                  ? `Igual que en ${mesEnPalabras(anterior)}.`
                  : `${plata(Math.abs(diferencia))} ${diferencia > 0 ? 'más' : 'menos'} que en `
                    + `${mesEnPalabras(anterior)}.`}
              </p>
            )}
          </Dato>

          {/* Seis meses, una sola serie y un solo color: no hay identidades
              que distinguir, hay una altura que comparar. Sin leyenda, sin
              números arriba de cada barra y sin grilla: lo que se lee es la
              forma, y el valor exacto del mes elegido ya está arriba en
              grande. El mes que se está mirando va en el color de la marca y
              el resto apagado, que es la manera de decir "estás acá" sin
              escribirlo. */}
          {serie.some((s) => s.total > 0) && (
            <div className="mt-5 flex h-24 items-end gap-1.5">
              {serie.map((s) => (
                <button
                  key={s.mes}
                  onClick={() => setMes(s.mes)}
                  className="group flex h-full flex-1 flex-col justify-end gap-1.5"
                  title={`${mesEnPalabras(s.mes)}: ${plata(s.total)}`}
                >
                  <div
                    className={'w-full rounded-t-[4px] transition-colors '
                      + (s.mes === mes ? 'bg-acento' : 'bg-linea group-hover:bg-acento/40')}
                    style={{ height: `${Math.max((s.total / techo) * 100, s.total > 0 ? 4 : 2)}%` }}
                  />
                  <span
                    className={'text-[0.625rem] leading-none '
                      + (s.mes === mes ? 'font-semibold text-tinta' : 'text-tenue')}
                  >
                    {s.mes.slice(5)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* ------------------------------------------------ tasa de cobro */}
          <Seccion acotacion={delMes && delMes.vencio > 0 ? plata(delMes.vencio) : undefined}>
            Tasa de cobro
          </Seccion>
          {tasa === null ? (
            <Vacio>En {mesEnPalabras(mes)} no venció ningún cargo.</Vacio>
          ) : (
            <>
              <Medidor
                titulo="De lo que venció este mes"
                derecha={`${tasa}%`}
                porcentaje={tasa}
              />
              <p className="mt-1 text-sm text-tenue">
                Entraron {plata(delMes!.entro)} de {plata(delMes!.vencio)} que vencieron.
                {delMes!.vencio > delMes!.entro
                  && ` Faltan ${plata(delMes!.vencio - delMes!.entro)}.`}
              </p>
            </>
          )}

          {/* --------------------------------------------------- las clases */}
          <Seccion>Clases y gente</Seccion>
          <div className="grid grid-cols-2 gap-3">
            <Indicador
              valor={delMes?.clasesDictadas ?? 0}
              al={(delMes?.clasesDictadas ?? 0) === 1 ? 'clase dictada' : 'clases dictadas'}
            />
            <Indicador
              valor={presentismo === null ? '—' : `${presentismo}%`}
              al={presentismo === null ? 'presentismo sin registrar' : 'de presentismo'}
            />
            <Indicador
              valor={delMes?.activos ?? 0}
              al={(delMes?.activos ?? 0) === 1 ? 'alumno activo' : 'alumnos activos'}
            />
            <Indicador
              valor={`+${delMes?.altas ?? 0} / −${delMes?.bajas ?? 0}`}
              al="altas y bajas del mes"
              tono={
                (delMes?.bajas ?? 0) > (delMes?.altas ?? 0) ? 'espera' : 'normal'
              }
            />
          </div>

          {(delMes?.clasesCanceladas ?? 0) > 0 && (
            <p className="mt-3 text-sm text-tenue">
              Y {delMes!.clasesCanceladas}{' '}
              {delMes!.clasesCanceladas === 1 ? 'clase cancelada' : 'clases canceladas'}.
            </p>
          )}

          {/* ------------------------------------- presentismo grupo a grupo */}
          <Seccion>Presentismo por grupo</Seccion>
          {gruposDelMes.length === 0 ? (
            <Vacio>
              Todavía no marcaste asistencia en {mesEnPalabras(mes)}.
            </Vacio>
          ) : (
            <>
              {/* De peor a mejor. El promedio del espacio esconde al grupo que
                  se está vaciando, que es justo el que hay que mirar: arriba
                  de todo va el que peor viene. */}
              {gruposDelMes.map((g) => (
                <Medidor
                  key={g.id}
                  titulo={g.nombre}
                  derecha={`${g.porcentaje}% · ${g.presentes}/${g.computadas}`}
                  porcentaje={g.porcentaje}
                />
              ))}
              <p className="mt-3 text-sm text-tenue">
                Cuenta sólo las clases donde marcaste asistencia. Los justificados
                no suman ni restan.
              </p>
            </>
          )}
        </>
      )}
    </Marco>
  );
}

// El mes anterior a uno dado, en 'YYYY-MM'.
function mesAnterior(mes: string): string {
  const [a, m] = mes.split('-').map(Number);
  return m === 1
    ? `${a - 1}-12`
    : `${a}-${String(m - 1).padStart(2, '0')}`;
}

// Los seis meses que terminan en el dado, del más viejo al más nuevo.
function ultimosSeis(mes: string): string[] {
  const salida = [mes];
  for (let i = 0; i < 5; i++) salida.unshift(mesAnterior(salida[0]));
  return salida;
}
