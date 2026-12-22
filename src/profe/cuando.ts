// ============================================================================
// CUÁNDO ES UN GRUPO, PARA LA HOJITA
//
// Lo usan la lista de grupos y el grupo por adentro. Vive aparte para que las dos
// digan lo mismo: es la misma hojita.
// ============================================================================
import { esDeUnSoloDia } from './datos';
import type { Grupo } from './datos';
import { DIA_CORTO } from '../comun/ui';
import { diaSemana } from '../comun/fechas';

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
