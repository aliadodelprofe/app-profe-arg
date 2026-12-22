// ============================================================================
// CÓMO SE LLAMA CADA COSA
//
// La app nombraba lo mismo de varias formas según quién la mirara. Desde el
// 22/12/2026 hay una sola palabra para cada cosa, y son estas:
//
//   lo que vimos  — lo que el profe anota de una clase. Ni "recap" ni "resumen":
//                   Resumen es la pestaña de los números.
//   avisó         — el alumno dijo que transfirió. No "declaró", que es de trámite.
//   cuota, clase  — lo que se debe, por su nombre. "Cargo" no se dice: es de tarjeta
//                   de crédito. Si hay que nombrar todo junto, el profe tiene
//                   cobros y el alumno tiene pagos.
//   escuela       — el lugar del profe en la app, aunque dé clases solo. No "espacio",
//                   que se confundía con la sala.
//   profe         — y no "profesor".
//   anotado       — y no "inscripto".
//
// En el código y en la base los nombres viejos siguen (charges, tenants, recap):
// cambiarlos no le sirve a nadie que use la app.
// ============================================================================

const esCuota = (concepto: string) => /^cuota\b/i.test(concepto);
const esClase = (concepto: string) => /^clase\b/i.test(concepto);

// "2 cuotas y 1 clase vencidas". Con algo que no sea ninguna de las dos —unos
// materiales, un recupero— se cuentan todas juntas con `resto`.
export function vencidas(conceptos: string[], resto: 'cobro' | 'pago'): string {
  const n = conceptos.length;
  const cuotas = conceptos.filter(esCuota).length;
  const clases = conceptos.filter(esClase).length;
  if (cuotas + clases < n) return `${n} ${resto}${n === 1 ? '' : 's'} ${n === 1 ? 'vencido' : 'vencidos'}`;
  const partes = [
    cuotas > 0 && `${cuotas} ${cuotas === 1 ? 'cuota' : 'cuotas'}`,
    clases > 0 && `${clases} ${clases === 1 ? 'clase' : 'clases'}`,
  ].filter(Boolean);
  return `${partes.join(' y ')} ${n === 1 ? 'vencida' : 'vencidas'}`;
}

// La pastilla de un renglón: "Vencida" una cuota, "Vencido" un cobro aparte.
export function vencido(concepto: string): string {
  return esCuota(concepto) || esClase(concepto) ? 'Vencida' : 'Vencido';
}
