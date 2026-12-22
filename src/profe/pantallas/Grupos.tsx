import { useState } from 'react';
import {
  traerGrupos, traerCuantosPorGrupo, periodoDe, hoyISO,
} from '../datos';
import type { Espacio, Formato, Grupo } from '../datos';
import {
  Marco, Aviso, Vacio, useCarga, Boton, Hoja, Esqueleto, DIA_CORTO,
} from '../../comun/ui';
import { TarjetaGrupo } from '../../comun/Tarjetas';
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

// Lo que va en la hojita. Los días sin repetir y la hora sólo si es una sola: con
// "martes 19 y jueves 21", mostrar una de las dos sería mentir la mitad.
function cuando(g: Grupo): { dias: string | null; hora: string | null; aparte: string | null } {
  if (g.horarios.length === 0) return { dias: null, hora: null, aparte: null };
  const orden = [...g.horarios].sort((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7));
  const dias = [...new Set(orden.map((h) => DIA_CORTO[h.weekday]))];
  const horas = [...new Set(orden.map((h) => h.start_time?.slice(0, 5) ?? null))];
  const hora = horas.length === 1 ? horas[0] : null;
  const salteado = orden.some((h) => h.por_mes);
  return {
    dias: dias.length > 2 ? `${dias.length} días` : dias.join(' · '),
    hora,
    // El horario escrito entero, sólo cuando la hojita no alcanza a decirlo.
    aparte: hora === null || dias.length > 2 || salteado
      ? orden
          .map((h) => [
            DIA_CORTO[h.weekday],
            h.start_time?.slice(0, 5),
            h.por_mes ? `(${h.por_mes}/mes)` : null,
          ].filter(Boolean).join(' '))
          .join(' · ')
      : null,
  };
}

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
          derecha={<Boton onClick={() => setCreando(true)}>Nuevo grupo</Boton>}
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
          Todavía no hay grupos en este espacio.
        </Vacio>
      )}

      {secciones.map((s, i) => (
        <section key={s.titulo} className={i > 0 ? 'mt-9' : undefined}>
          {/* Con un solo tipo de grupo el título no separa nada. */}
          {secciones.length > 1 && (
            <h2 className="mb-3 text-lg font-bold tracking-[-0.02em] text-tinta">{s.titulo}</h2>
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
