// ============================================================================
// MI PROGRESO — lo que el alumno lleva hecho
//
// LA TRAMPA QUE NO PISAMOS. El camino obvio para una pantalla que se llama
// "progreso" es la mecánica de juego: rachas, medallas, "¡llevás 12 clases
// seguidas!", confeti al abrir. Es el camino Duolingo y acá está prohibido por
// la misma razón que el brief de la marca descarta la magia: la celebración va
// en el resultado, nunca en el envoltorio. Un adulto que paga por aprender a
// bailar no necesita que una app lo felicite; necesita saber dónde está.
//
// Y hay una razón más dura. Una racha premia la asistencia perfecta y, por lo
// tanto, castiga faltar. El alumno que se enferma dos semanas vuelve y lo
// primero que ve es que perdió algo. Esta app no puede permitirse hacer sentir
// mal a alguien por no haber ido a clase: su profesor lo quiere de vuelta, no
// avergonzado.
//
// Entonces lo que hay acá son hechos: cuántas clases tomó, de qué, con qué
// regularidad. Sin adjetivos, sin metas que no fijó y sin premios.
//
// SIN DATOS NO ES CERO. Si el profe no marcó asistencia, la pantalla lo dice.
// Un alumno que fue a todas y cuyo profe nunca tomó lista no tiene 0% de
// presentismo: tiene un profe que no marca.
// ============================================================================
import type { MiArreglo, MiClase, MiAsistencia, MiCuotaPagada } from '../datos';
import {
  Dato, Indicador, Barritas, Vacio, Aviso, Esqueleto,
} from '../../comun/ui';
import { Panel, PanelDeDisciplinas, Rotulo } from '../../comun/Tarjetas';
import { diaYMes, diaYMesCorto, mesCorto, mesDe, mesDeCorte, mesEnPalabras, hoyISO, NOMBRE_MES, plata } from '../../comun/fechas';
import { ahorroAcumulado, ahorroConCuota, clasesPorAnioDe } from '../../comun/precios';

export default function MiProgreso({
  clases,
  asistencias,
  arreglos,
  cuotasPagadas,
  error,
}: {
  clases: MiClase[] | null;
  asistencias: MiAsistencia[] | null;
  arreglos: MiArreglo[];
  cuotasPagadas: MiCuotaPagada[];
  error: string | null;
}) {
  if (error) return <Aviso>{error}</Aviso>;
  if (!clases || !asistencias) return <Esqueleto filas={4} />;

  const estado = new Map(asistencias.map((a) => [a.session_id, a.status]));

  // Sólo las clases que ya pasaron y no se cancelaron. Una clase del jueves
  // que viene no es una clase a la que faltó.
  const hoy = hoyISO();
  const dadas = clases.filter((c) => c.status !== 'cancelled' && c.date <= hoy);

  const marcadas = dadas.filter((c) => estado.has(c.id));
  const presentes = marcadas.filter((c) => estado.get(c.id) === 'present');
  const ausentes = marcadas.filter((c) => estado.get(c.id) === 'absent');

  // El justificado no cuenta para ningún lado, igual que del lado del profe.
  const computadas = presentes.length + ausentes.length;
  const presentismo = computadas > 0
    ? Math.round((presentes.length / computadas) * 100)
    : null;

  // Por estilo, contando las clases a las que FUE. Es la pregunta "¿cuánta
  // bachata llevo?", no "¿cuántas clases hubo?".
  const porEstilo = new Map<string, string[]>();
  for (const c of presentes) {
    const nombre = c.grupo?.disciplina?.name ?? 'Otras clases';
    porEstilo.set(nombre, [...(porEstilo.get(nombre) ?? []), c.date]);
  }
  // Desde cuándo y cuándo fue la última: es lo que cuenta un recorrido, y un
  // número solo no lo dice.
  const estilos = [...porEstilo.entries()]
    .map(([nombre, fechas]) => {
      const orden = [...fechas].sort();
      const ultima = diaYMesCorto(orden[orden.length - 1], hoy);
      return {
        nombre,
        cuantas: fechas.length,
        cuando: fechas.length === 1
          ? `el ${ultima}`
          : `desde ${mesDeCorte(mesDe(orden[0]), hoy)} · la última, el ${ultima}`,
      };
    })
    .sort((x, y) => y.cuantas - x.cuantas);

  // Los últimos seis meses, del más viejo al más nuevo.
  const serie = ultimos(mesDe(hoy), 6).map((m) => ({
    mes: m,
    cuantas: presentes.filter((c) => mesDe(c.date) === m).length,
  }));

  const primera = [...presentes].sort((a, b) => (a.date < b.date ? -1 : 1))[0];

  // Las clases que ese mes tuvo la agenda de un grupo, mientras estuvo anotado: las
  // de antes no eran suyas, y las canceladas nadie las habría pagado.
  const clasesDe = (grupoId: string, mes: string, desde: string | null, hasta: string | null) =>
    clases.filter((c) => c.group_id === grupoId && c.status !== 'cancelled' && mesDe(c.date) === mes
      && (!desde || c.date >= desde) && (!hasta || c.date <= hasta)).length;

  // Los grupos donde HOY paga la cuota, con las clases que este mes tiene la
  // agenda.
  const esteMes = mesDe(hoy);
  const ahorro = ahorroConCuota(
    arreglos
      .filter((a) => a.grupo && a.billing_mode === 'per_period'
        && (!a.start_date || a.start_date <= hoy) && (!a.end_date || a.end_date >= hoy))
      .map((a) => ({
        porClase: a.grupo!.price_per_session,
        porMes: a.grupo!.price_per_period,
        clasesAlAnio: clasesPorAnioDe(a.grupo!.horarios ?? []),
        clasesDelMes: clasesDe(a.grupo!.id, esteMes, a.start_date, a.end_date),
      })),
  );

  // Sólo si hay algún mes además de este: si no, repetiría el número de al lado.
  const acumulado = ahorroAcumulado(
    cuotasPagadas
      .filter((c) => c.mes <= esteMes)
      .map((c) => ({ ...c, clases: clasesDe(c.grupoId, c.mes, c.desde, c.hasta) })),
  );
  const llevaAhorrado = acumulado && acumulado.desde < esteMes && acumulado.total > 0 ? acumulado : null;

  if (dadas.length === 0) {
    return <Vacio>Todavía no tuviste clases. Después de la primera, vas a ver tu progreso acá.</Vacio>;
  }

  return (
    <>
      <Panel>
        <Dato
          valor={String(presentes.length)}
          al={presentes.length === 1 ? 'clase tomada' : 'clases tomadas'}
        >
          {primera && (
            <p className="mt-2 text-sm text-tenue">
              La primera, el {diaYMes(primera.date, hoy)}.
            </p>
          )}
        </Dato>

        {/* Seis meses de regularidad: si viene parejo, si aflojó, si volvió. */}
        <Barritas
          datos={serie.map((x) => ({
            clave: x.mes,
            valor: x.cuantas,
            etiqueta: mesCorto(x.mes),
            titulo: `${mesEnPalabras(x.mes)}: ${x.cuantas} ${x.cuantas === 1 ? 'clase' : 'clases'}`,
          }))}
        />
      </Panel>

      <Rotulo>Cómo venís</Rotulo>
      <div className="grid grid-cols-2 gap-3">
        <Indicador
          valor={presentismo === null ? '—' : `${presentismo}%`}
          al={presentismo === null ? 'tu profe todavía no tomó asistencia' : 'de asistencia'}
        />
        <Indicador
          valor={dadas.length}
          al={dadas.length === 1 ? 'clase en total' : 'clases en total'}
        />
      </div>

      {marcadas.length > 0 && marcadas.length < dadas.length && (
        <p className="mt-3 text-sm text-tenue">
          {marcadas.length === 1
            ? 'Sólo cuenta la que tiene asistencia tomada.'
            : `Sólo cuentan las ${marcadas.length} con asistencia tomada.`}
        </p>
      )}

      {/* Antes de las disciplinas, para que se vea sin bajar tanto: es una razón
          para seguir con la cuota. Sin cuota, o si no le conviene, no hay nada que
          decir. */}
      {(ahorro.anual > 0 || llevaAhorrado) && (
        <>
          <Rotulo>{ahorro.anual > 0 ? 'Lo que ahorrás con la cuota mensual' : 'Lo que ahorraste con la cuota mensual'}</Rotulo>
          <div className="grid grid-cols-2 gap-3">
            {/* Lo que ya ahorró va primero y a todo el ancho: es un hecho. Los otros
                dos son lo que corresponde si sigue viniendo. */}
            {llevaAhorrado && (
              <div className="col-span-2">
                <Panel>
                  <p className="plata text-3xl font-bold leading-none tracking-[-0.03em] text-acento">
                    {plata(llevaAhorrado.total)}
                  </p>
                  <p className="mt-2 text-[0.9375rem] leading-snug text-tenue">
                    {ahorro.anual > 0 ? 'llevás ahorrados' : 'mientras la pagaste,'} desde{' '}
                    {mesDeCorte(llevaAhorrado.desde, hoy)}
                  </p>
                </Panel>
              </div>
            )}
            {ahorro.delMes > 0 && (
              <Indicador
                valor={plata(ahorro.delMes)}
                al={`en ${NOMBRE_MES[Number(esteMes.slice(5)) - 1]}, con ${ahorro.clases} ${ahorro.clases === 1 ? 'clase' : 'clases'}`}
              />
            )}
            {ahorro.anual > 0 && (
              <div className={'grid ' + (ahorro.delMes > 0 ? '' : 'col-span-2')}>
                <Indicador valor={plata(ahorro.anual)} al="en un año" />
              </div>
            )}
          </div>
          <p className="mt-3 text-sm leading-snug text-tenue">
            Es lo que pagarías de más si pagaras por clase.
          </p>
        </>
      )}

      {estilos.length > 0 && (
        <>
          <Rotulo>Lo que llevás hecho</Rotulo>
          <PanelDeDisciplinas filas={estilos} />
        </>
      )}
    </>
  );
}

// Los N meses que terminan en el dado, del más viejo al más nuevo.
function ultimos(mes: string, n: number): string[] {
  const salida = [mes];
  for (let i = 0; i < n - 1; i++) {
    const [a, m] = salida[0].split('-').map(Number);
    salida.unshift(m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`);
  }
  return salida;
}
