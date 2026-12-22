// ============================================================================
// CUÁNDO ES UN GRUPO, PARA LA HOJITA
//
// La hojita es de la lista de grupos. Adentro del grupo se dice con todas las letras:
// es `cuandoEntero`, acá abajo.
// ============================================================================
import { esDeUnSoloDia } from './datos';
import type { Grupo } from './datos';
import { DIA_CORTO } from '../comun/ui';
import { diaSemana, diaYMes, duracionEnPalabras, NOMBRE_DIA } from '../comun/fechas';

// Lo que va en la hojita. Los días sin repetir y la hora sólo si es una sola: con
// "martes 19 y jueves 21", mostrar una de las dos sería mentir la mitad.
export function cuando(g: Grupo): { dias: string | null; hora: string | null; aparte: string | null } {
  if (g.horarios.length === 0) {
    // Un taller de un solo día no tiene "fechas sueltas": tiene una, y es esa.
    if (esDeUnSoloDia(g) && g.start_date) {
      const [, mes, dia] = g.start_date.split('-');
      return { dias: diaSemana(g.start_date).slice(0, 3), hora: `${dia}/${mes}`, aparte: null };
    }
    return { dias: null, hora: null, aparte: null };
  }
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

const conMayuscula = (t: string) => t[0].toUpperCase() + t.slice(1);

// "Martes a las 20:00, 1 hora y media". Un renglón por día.
//
// `suClase` es la de un taller de un solo día: la hora está en la clase y no en el
// grupo, que no tiene horario fijo.
export function cuandoEntero(
  g: Grupo,
  hoy: string,
  suClase?: { start_time: string | null; duration_min: number | null },
): string[] {
  const conHora = (dia: string, h?: { start_time: string | null; duration_min: number | null }) =>
    [
      conMayuscula(dia) + (h?.start_time ? ` a las ${h.start_time.slice(0, 5)}` : ''),
      duracionEnPalabras(h?.duration_min),
    ].filter(Boolean).join(', ');

  if (g.horarios.length > 0) {
    return [...g.horarios]
      .sort((a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7)
        || (a.start_time ?? '').localeCompare(b.start_time ?? ''))
      .map((h) => conHora(NOMBRE_DIA[h.weekday], h) + (h.por_mes ? ` (${h.por_mes} por mes)` : ''));
  }
  if (esDeUnSoloDia(g) && g.start_date) {
    return [conHora(`${diaSemana(g.start_date)} ${diaYMes(g.start_date, hoy)}`, suClase)];
  }
  return ['Sin día fijo'];
}
