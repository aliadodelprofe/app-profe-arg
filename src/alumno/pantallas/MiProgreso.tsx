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
import type { MiClase, MiAsistencia } from '../datos';
import {
  Dato, Indicador, Barritas, Vacio, Aviso, Esqueleto,
} from '../../comun/ui';
import { Panel, PanelDeDisciplinas, Rotulo } from '../../comun/Tarjetas';
import { diaYMes, mesDe, mesEnPalabras, fecha, hoyISO } from '../../comun/fechas';

export default function MiProgreso({
  clases,
  asistencias,
  error,
}: {
  clases: MiClase[] | null;
  asistencias: MiAsistencia[] | null;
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
    const nombre = c.grupo?.disciplina?.name ?? 'Sin disciplina';
    porEstilo.set(nombre, [...(porEstilo.get(nombre) ?? []), c.date]);
  }
  // Desde cuándo y cuándo fue la última: es lo que cuenta un recorrido, y un
  // número solo no lo dice.
  const estilos = [...porEstilo.entries()]
    .map(([nombre, fechas]) => {
      const orden = [...fechas].sort();
      const ultima = diaYMes(orden[orden.length - 1], hoy);
      return {
        nombre,
        cuantas: fechas.length,
        cuando: fechas.length === 1
          ? `el ${ultima}`
          : `desde ${mesEnPalabras(mesDe(orden[0]))} · la última, el ${ultima}`,
      };
    })
    .sort((x, y) => y.cuantas - x.cuantas);

  // Los últimos seis meses, del más viejo al más nuevo.
  const serie = ultimos(mesDe(hoy), 6).map((m) => ({
    mes: m,
    cuantas: presentes.filter((c) => mesDe(c.date) === m).length,
  }));

  const primera = [...presentes].sort((a, b) => (a.date < b.date ? -1 : 1))[0];

  if (dadas.length === 0) {
    return <Vacio>Todavía no tuviste ninguna clase acá.</Vacio>;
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
              La primera fue el {fecha(primera.date)}.
            </p>
          )}
        </Dato>

        {/* Seis meses de regularidad: si viene parejo, si aflojó, si volvió. */}
        <Barritas
          datos={serie.map((x) => ({
            clave: x.mes,
            valor: x.cuantas,
            etiqueta: x.mes.slice(5),
            titulo: `${mesEnPalabras(x.mes)}: ${x.cuantas} ${x.cuantas === 1 ? 'clase' : 'clases'}`,
          }))}
        />
      </Panel>

      <Rotulo>Cómo venís</Rotulo>
      <div className="grid grid-cols-2 gap-3">
        <Indicador
          valor={presentismo === null ? '—' : `${presentismo}%`}
          al={presentismo === null ? 'tu profe no marcó asistencia' : 'de las clases que te tocaron'}
        />
        <Indicador
          valor={dadas.length}
          al={dadas.length === 1 ? 'clase hubo en total' : 'clases hubo en total'}
        />
      </div>

      {marcadas.length < dadas.length && (
        <p className="mt-3 text-sm text-tenue">
          De {dadas.length} clases, {marcadas.length}{' '}
          {marcadas.length === 1 ? 'tiene' : 'tienen'} asistencia marcada. El resto
          no se cuenta para ningún lado.
        </p>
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
