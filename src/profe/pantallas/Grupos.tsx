import { useState } from 'react';
import {
  traerGrupos, traerCuantosPorGrupo, periodoDe, hoyISO, diaYMes,
} from '../datos';
import type { Espacio, Formato, Grupo } from '../datos';
import {
  Marco, Aviso, Vacio, useCarga, Boton, Hoja, Esqueleto, Desplegable, Lista, Subrayadas,
} from '../../comun/ui';
import { FilaGrupo } from '../../comun/Tarjetas';
import { cuando } from '../cuando';
import FormularioGrupo from './FormularioGrupo';
import PortadaDelEspacio from './PortadaDelEspacio';

// UN TIPO POR VEZ (24/12/2026). Iban los tres en una sola lista, uno abajo del otro, y
// después las terminadas: con doce grupos eran tres pantallas de celular. Las pestañas son
// las subrayadas y no la carpeta, que queda para Cobros (ver `Subrayadas`).
//
// Sólo está la pestaña del tipo que tiene algo, y con un tipo solo no hay pestañas.
//
// Adentro de cada una van en el orden de la semana, que empieza el lunes. Alfabético
// ponía el del jueves antes que el del martes porque uno se llama "Avanzados".
const TIPOS: { formato: Formato; titulo: string }[] = [
  { formato: 'regular', titulo: 'Regulares' },
  { formato: 'cycle', titulo: 'Formaciones' },
  { formato: 'private', titulo: 'Particulares' },
];

const enLaSemana = (g: Grupo) =>
  g.horarios.length === 0
    ? '9'
    : [...g.horarios]
        .map((h) => `${(h.weekday + 6) % 7} ${h.start_time ?? ''}`)
        .sort()[0];

const terminado = (g: Grupo) =>
  g.format === 'cycle' && g.end_date !== null && g.end_date < hoyISO();

export default function Grupos({
  espacio,
  tipo,
  alCambiarTipo,
  alVolver,
  alElegir,
}: {
  espacio: Espacio;
  // Qué pestaña está abierta. Vive afuera: al volver de un particular hay que caer en
  // Particulares, y esta pantalla se desarma cada vez que se entra a un grupo.
  tipo: Formato | null;
  alCambiarTipo: (t: Formato) => void;
  // Sin alVolver, el profesor tiene un solo espacio y no hay lista adonde
  // volver. La barra de abajo es la navegación; este "volver" es la excepción.
  alVolver?: () => void;
  alElegir: (grupo: Grupo) => void;
}) {
  const { datos, error, recargar } = useCarga(() => traerGrupos(espacio.id), [espacio.id]);
  // Si falla, las tarjetas salen igual, sin el número.
  const cuantos = useCarga(() => traerCuantosPorGrupo(espacio.id), [espacio.id]);
  const [creando, setCreando] = useState(false);

  const hoy = hoyISO();
  const pestanas = TIPOS
    .map(({ formato, titulo }) => {
      const suyos = (datos ?? []).filter((g) => g.format === formato);
      return {
        formato,
        titulo,
        activos: suyos
          .filter((g) => !terminado(g))
          .sort((a, b) => enLaSemana(a).localeCompare(enLaSemana(b))),
        // De la última a la primera: si se busca una, es de las recientes.
        terminados: suyos
          .filter(terminado)
          .sort((a, b) => (b.end_date ?? '').localeCompare(a.end_date ?? '')),
      };
    })
    .filter((p) => p.activos.length + p.terminados.length > 0);
  const actual = pestanas.find((p) => p.formato === tipo)
    // Sin elegir todavía, la primera que tenga algo en marcha.
    ?? pestanas.find((p) => p.activos.length > 0)
    ?? pestanas[0];

  const fila = (g: Grupo) => {
    const { dias, hora, aparte } = cuando(g);
    return (
      <FilaGrupo
        key={g.id}
        nombre={g.name}
        dias={dias}
        hora={hora}
        horario={aparte}
        // En una formación, hasta cuándo dura. En las demás, qué es y dónde.
        detalle={periodoDe(g, hoy)
          ?? [g.disciplina?.name, g.level, g.online ? 'online' : g.venue].filter(Boolean).join(' · ')}
        alumnos={cuantos.datos ? cuantos.datos.get(g.id) ?? 0 : null}
        cupo={g.capacity}
        apagada={terminado(g)}
        alTocar={() => alElegir(g)}
      />
    );
  };

  return (
    <Marco
      conBarra
      portada={
        <PortadaDelEspacio
          titulo="Grupos" espacio={espacio} alCambiarEspacio={alVolver}
          // En el celular, corto: al lado va el logo, y el título ya dice "Grupos".
          derecha={
            <Boton onClick={() => setCreando(true)} aria-label="Nuevo grupo">
              <span className="sm:hidden">+ Nuevo</span>
              <span className="hidden sm:inline">Nuevo grupo</span>
            </Boton>
          }
        />
      }
    >
      {error && <Aviso>{error}</Aviso>}
      {!datos && !error && <Esqueleto />}
      {datos?.length === 0 && (
        <Vacio
          pasos={[
            ['Ponele nombre', '"Bachata principiantes, martes".'],
            ['Elegí el día y la hora', 'Las clases del mes se crean solas.'],
            ['Poné el precio', 'Por clase, por mes, o los dos.'],
          ]}
        >
          Todavía no tenés ningún grupo.
        </Vacio>
      )}

      {pestanas.length > 1 && (
        <Subrayadas<Formato>
          chicas
          valor={actual.formato}
          alElegir={alCambiarTipo}
          opciones={pestanas.map((p) => ({
            id: p.formato, texto: p.titulo, cuantos: p.activos.length,
          }))}
        />
      )}

      {actual && (
        // La `key`, para que "Terminadas" arranque cerrada al cambiar de pestaña.
        <div key={actual.formato} className="anim-aparecer">
          {actual.activos.length > 0
            ? <Lista enPanel>{actual.activos.map(fila)}</Lista>
            : <Vacio>No tenés ninguna formación en marcha.</Vacio>}
          {actual.terminados.length > 0 && (
            <Desplegable
              titulo="Terminadas"
              resumen={`${actual.terminados.length} · la última, el ${diaYMes(actual.terminados[0].end_date!, hoy)}`}
            >
              <Lista enPanel>{actual.terminados.map(fila)}</Lista>
            </Desplegable>
          )}
        </div>
      )}

      {creando && (
        <Hoja titulo="Nuevo grupo" alCerrar={() => setCreando(false)}>
          <FormularioGrupo
            espacio={espacio}
            alCerrar={() => setCreando(false)}
            alGuardar={(g) => { setCreando(false); alCambiarTipo(g.format); recargar(); }}
          />
        </Hoja>
      )}
    </Marco>
  );
}
