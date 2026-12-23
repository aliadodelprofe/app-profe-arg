import { useState } from 'react';
import {
  traerGrupos, traerCuantosPorGrupo, periodoDe, hoyISO,
} from '../datos';
import type { Espacio, Formato, Grupo } from '../datos';
import {
  Marco, Aviso, Vacio, useCarga, Boton, Hoja, Esqueleto,
} from '../../comun/ui';
import { Panel, Rotulo, TarjetaGrupo } from '../../comun/Tarjetas';
import { cuando } from '../cuando';
import FormularioGrupo from './FormularioGrupo';
import PortadaDelEspacio from './PortadaDelEspacio';

// Los grupos van juntos por tipo, y adentro de cada tipo en el orden de la
// semana, que empieza el lunes. Alfabético ponía el del jueves antes que el del
// martes porque uno se llama "Avanzados".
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
  alVolver,
  alElegir,
}: {
  espacio: Espacio;
  // Sin alVolver, el profesor tiene un solo espacio y no hay lista adonde
  // volver. La barra de abajo es la navegación; este "volver" es la excepción.
  alVolver?: () => void;
  alElegir: (grupo: Grupo) => void;
}) {
  const { datos, error, recargar } = useCarga(() => traerGrupos(espacio.id), [espacio.id]);
  // Si falla, las tarjetas salen igual, sin el número.
  const cuantos = useCarga(() => traerCuantosPorGrupo(espacio.id), [espacio.id]);
  const [creando, setCreando] = useState(false);

  const secciones = [
    ...TIPOS.map(({ formato, titulo }) => ({
      titulo, grupos: (datos ?? []).filter((g) => g.format === formato && !terminado(g)),
    })),
    { titulo: 'Terminadas', grupos: (datos ?? []).filter(terminado) },
  ].filter((s) => s.grupos.length > 0);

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
      {!datos && !error && <Panel><Esqueleto /></Panel>}
      {datos?.length === 0 && (
        <Vacio
          enPanel
          pasos={[
            ['Ponele nombre', '"Bachata principiantes, martes".'],
            ['Elegí el día y la hora', 'Las clases del mes se crean solas.'],
            ['Poné el precio', 'Por clase, por mes, o los dos.'],
          ]}
        >
          Todavía no tenés ningún grupo.
        </Vacio>
      )}

      {secciones.map((s, i) => (
        <section key={s.titulo}>
          {/* Con un solo tipo de grupo el título no separa nada. */}
          {secciones.length > 1 && (
            <Rotulo primero={i === 0}>{s.titulo}</Rotulo>
          )}
          <div className="anim-escalera flex flex-col gap-3">
            {[...s.grupos]
              .sort((a, b) => enLaSemana(a).localeCompare(enLaSemana(b)))
              .map((g) => {
                const { dias, hora, aparte } = cuando(g);
                return (
                  <TarjetaGrupo
                    key={g.id}
                    nombre={g.name}
                    dias={dias}
                    hora={hora}
                    horario={aparte}
                    detalle={
                      [g.disciplina?.name, g.level, g.online ? 'online' : g.venue]
                        .filter(Boolean)
                        .join(' · ')
                    }
                    nota={periodoDe(g, hoyISO())}
                    alumnos={cuantos.datos ? cuantos.datos.get(g.id) ?? 0 : null}
                    cupo={g.capacity}
                    apagada={terminado(g)}
                    alTocar={() => alElegir(g)}
                  />
                );
              })}
          </div>
        </section>
      ))}

      {creando && (
        <Hoja titulo="Nuevo grupo" alCerrar={() => setCreando(false)}>
          <FormularioGrupo
            espacio={espacio}
            alCerrar={() => setCreando(false)}
            alGuardar={() => { setCreando(false); recargar(); }}
          />
        </Hoja>
      )}
    </Marco>
  );
}
