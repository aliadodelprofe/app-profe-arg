// ============================================================================
// Cuentas de fechas — sin nada de Supabase adentro, a propósito.
//
// Es la lógica más fácil de arruinar de todo el proyecto y la que menos se
// nota cuando falla: una clase que aparece un día corrido no rompe nada, solo
// deja a un alumno parado en la puerta. Vive separada para poder probarla
// sola, sin base de datos ni navegador.
//
// Todas las cuentas van en UTC. Sumar días en hora local corre una fecha
// cuando cambia el horario de verano, y aparece una clase el lunes que tenía
// que ser martes.
// ============================================================================
export const NOMBRE_DIA = [
  'domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado',
];

function aFecha(iso: string): Date {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d));
}

export function sumarDias(iso: string, dias: number): string {
  const f = aFecha(iso);
  f.setUTCDate(f.getUTCDate() + dias);
  return f.toISOString().slice(0, 10);
}

export function diaSemana(iso: string): string {
  return NOMBRE_DIA[aFecha(iso).getUTCDay()];
}

export function mesDe(iso: string): string {
  return iso.slice(0, 7);
}

// El día de hoy según el reloj del profesor, no según UTC: si son las 22 en
// Buenos Aires, hoy es hoy y no mañana.
export function hoyISO(): string {
  const f = new Date();
  const mm = String(f.getMonth() + 1).padStart(2, '0');
  const dd = String(f.getDate()).padStart(2, '0');
  return `${f.getFullYear()}-${mm}-${dd}`;
}

// ----------------------------------------------------------------------------
// EL ORDEN DEL DÍA
//
// Las clases de hoy en el orden en que importan, que no es el del reloj:
//
//   1. la que está pasando, o la que viene si no hay ninguna en curso;
//   2. las que siguen, por hora;
//   3. las que ya terminaron, la más reciente primero.
//
// Las terminadas van al final y no desaparecen: es muy común que al profe le
// falte tomar la asistencia de la que acaba de dar.
//
// Recibe las clases de HOY por hora. Sin duración cargada se cuenta una hora, y
// una clase sin hora no termina nunca, porque no hay cómo saberlo. `ahora` son
// los minutos desde la medianoche; se puede pasar para probarlo.
// ----------------------------------------------------------------------------
export type EstadoDeClase = 'ahora' | 'primera' | 'despues' | 'termino';

type ConHora = { start_time: string | null; duration_min: number | null };

const minutosDeAhora = () => {
  const f = new Date();
  return f.getHours() * 60 + f.getMinutes();
};

export function agendaDelDia<T extends ConHora>(
  clases: T[],
  ahora: number = minutosDeAhora(),
): { clase: T; estado: EstadoDeClase }[] {
  const empieza = (c: T) => {
    if (!c.start_time) return null;
    const [h, m] = c.start_time.split(':').map(Number);
    return h * 60 + m;
  };
  const termino = (c: T) => {
    const e = empieza(c);
    return e !== null && e + (c.duration_min ?? 60) <= ahora;
  };
  const enCurso = (c: T) => {
    const e = empieza(c);
    return e !== null && e <= ahora && !termino(c);
  };

  const pendientes = clases.filter((c) => !termino(c));
  return [
    ...pendientes.map((clase, i) => ({
      clase,
      estado: (enCurso(clase) ? 'ahora' : i === 0 ? 'primera' : 'despues') as EstadoDeClase,
    })),
    ...clases.filter(termino).reverse().map((clase) => ({
      clase, estado: 'termino' as EstadoDeClase,
    })),
  ];
}

// La que toca, cuando hace falta una sola.
export function laDeAhora<T extends ConHora>(clases: T[]): T | null {
  return agendaDelDia(clases)[0]?.clase ?? null;
}

export function fechasSemanales(desde: string, cuantas: number): string[] {
  return Array.from({ length: cuantas }, (_, i) => sumarDias(desde, i * 7));
}

// ----------------------------------------------------------------------------
// Acá vivían finDelMesSiguiente, ocurrencias y clasesFaltantes: la regla de qué
// clases faltan crear en un grupo con horario fijo.
//
// Se mudaron a la base en la migración 0018, a la función asegurar_clases().
// El motivo: esa regla ahora también la corre una tarea programada, sin
// navegador, y una regla que se ejecuta desde dos lados tiene que vivir en un
// solo lado. Si estuviera en los dos, el día que cambiemos una y nos olvidemos
// de la otra, la app y la tarea van a crear clases distintas sin avisar.
//
// Se prueba en supabase/tests/clases_automaticas.sql.
// ----------------------------------------------------------------------------

export const NOMBRE_MES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

// '2026-09' -> 'septiembre 2026'
export function mesEnPalabras(period: string): string {
  const [a, m] = period.split('-').map(Number);
  return `${NOMBRE_MES[m - 1]} ${a}`;
}

// El último día de ese mes, que es el vencimiento natural de una cuota.
export function finDelMes(period: string): string {
  const [a, m] = period.split('-').map(Number);
  return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
}

// El primer día de ese mes. Es el vencimiento de una cuota mensual: se cobra
// al empezar el mes, no al terminarlo. Si venciera al final, el alumno cursa
// las cuatro clases y recién ahí se ve que no pagó — y para entonces ya cursó.
export function inicioDelMes(period: string): string {
  return `${period}-01`;
}

// 'octubre' si es de este año, 'octubre 2025' si no. El año solo aparece
// cuando agrega algo: en una lista de clases del año en curso, repetir 2026
// doce veces no informa nada.
export function mesDeCorte(period: string, hoy: string): string {
  const [a, m] = period.split('-').map(Number);
  return a === Number(hoy.slice(0, 4)) ? NOMBRE_MES[m - 1] : `${NOMBRE_MES[m - 1]} ${a}`;
}

// 'nov', para abajo de una barra. Iba el número, y "07 08 09" hay que traducirlo.
export function mesCorto(period: string): string {
  return NOMBRE_MES[Number(period.slice(5, 7)) - 1].slice(0, 3);
}

// '15 de marzo', y el año sólo si no es este.
export function diaYMes(iso: string, hoy: string): string {
  const [a, m, d] = iso.split('-').map(Number);
  return `${d} de ${NOMBRE_MES[m - 1]}` + (a === Number(hoy.slice(0, 4)) ? '' : ` de ${a}`);
}

// '15 mar', para los renglones angostos de una lista: con el mes entero, "del 4 de febrero
// al 25 de marzo de 2027" ocupaba dos. Sin "de": "15 de mar" no se dice.
export function diaYMesCorto(iso: string, hoy: string): string {
  const [a, , d] = iso.split('-').map(Number);
  return `${d} ${mesCorto(iso)}` + (a === Number(hoy.slice(0, 4)) ? '' : ` ${a}`);
}

// 'Clase 08/09/2026' -> 'Clase del 8 sep'. El nombre de un cobro lo escribe la base con la
// fecha entera; los que no la traen ("Cuota septiembre") quedan igual.
export function conFechaCorta(concepto: string, hoy: string): string {
  return concepto.replace(/(\d{2})\/(\d{2})\/(\d{4})/,
    (_, d, m, a) => `del ${diaYMesCorto(`${a}-${m}-${d}`, hoy)}`);
}

// Cuánto falta para un día que viene: "mañana", "en 5 días".
export function cuantoFalta(iso: string, hoy: string): string {
  const dias = Math.round((aFecha(iso).getTime() - aFecha(hoy).getTime()) / 86_400_000);
  return dias <= 0 ? 'hoy' : dias === 1 ? 'mañana' : `en ${dias} días`;
}

// Parte una lista YA ORDENADA en tramos por mes, respetando ese orden. No
// ordena ni agrupa por su cuenta: si la lista viene de la más nueva a la más
// vieja, los tramos salen igual. Agrupar y reordenar al mismo tiempo es cómo
// una lista termina mostrando noviembre arriba de diciembre.
export function porMes<T>(items: T[], fechaDe: (x: T) => string): { mes: string; items: T[] }[] {
  const tramos: { mes: string; items: T[] }[] = [];
  for (const x of items) {
    const mes = mesDe(fechaDe(x));
    const ultimo = tramos[tramos.length - 1];
    if (ultimo && ultimo.mes === mes) ultimo.items.push(x);
    else tramos.push({ mes, items: [x] });
  }
  return tramos;
}

// '2026-09' -> '2026-10'
export function mesSiguiente(period: string): string {
  const [a, m] = period.split('-').map(Number);
  return new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 7);
}

// ---------------------------------------------------------------------------
// Formato para mostrar. Viven acá porque las usan las dos apps, la del
// profesor y la del alumno.
// ---------------------------------------------------------------------------
// UNA MARCA DE TIEMPO NO ES UNA FECHA, Y EL DÍA QUE LE TOCA DEPENDE DE DÓNDE
// ESTÁS PARADO.
//
// La base guarda dos cosas distintas con la misma pinta de texto: una fecha
// sola ('2026-10-30', como due_date o paid_on) y una marca de tiempo con huso
// ('2026-10-30T22:43:56.720398+00:00', como declared_at o confirmed_at).
//
// Esto devuelve el día que le corresponde a la marca de tiempo SEGÚN EL RELOJ
// DE QUIEN MIRA, igual que hoyISO(). Un pago avisado a las 21:30 del 31 en
// Buenos Aires son las 00:30 del 1 en UTC: recortar el texto a los primeros
// diez caracteres —que es lo que hacían tres pantallas por su cuenta— le
// cambia el día al alumno, y de paso lo manda al mes siguiente cuando la
// lista se agrupa por mes.
export function diaLocal(iso: string): string {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return iso;
  const mm = String(t.getMonth() + 1).padStart(2, '0');
  const dd = String(t.getDate()).padStart(2, '0');
  return `${t.getFullYear()}-${mm}-${dd}`;
}

// '2026-10-30' -> '30/10/2026'
//
// Acepta las dos formas, y no por comodidad: la versión anterior partía el
// texto por los guiones y nada más, así que una marca de tiempo salía impresa
// como "30T22:43:56.720398+00:00/10/2026". No fallaba: dibujaba basura, que
// es peor, porque no hay nada que avise.
//
// La fecha sola se sigue partiendo a mano A PROPÓSITO. new Date('2026-10-30')
// se lee como medianoche UTC, y en Buenos Aires eso es el 29 a las 21: pasar
// una fecha sola por Date es cómo una app te muestra el día anterior al que
// dice la base.
export function fecha(iso: string): string {
  // El ' ' es por las dudas: Postgres por PostgREST siempre manda la T, pero
  // la forma con espacio existe y no la parsean todos los navegadores igual.
  // Mejor tratarla como marca de tiempo y que Date decida, que partirla por
  // los guiones y escupir "30 22:43:56+00/10/2026".
  const soloFecha = !iso.includes('T') && !iso.includes(' ');
  const [a, m, d] = (soloFecha ? iso : diaLocal(iso)).split('-');
  return `${d}/${m}/${a}`;
}

// Acepta undefined además de null, y no porque dé lo mismo: un dato que falta
// es un dato que falta y se muestra como raya. Lo que no puede pasar es que
// una columna que no vino en una consulta tire abajo la pantalla entera, que
// es exactamente lo que pasaba cuando acá entraba un undefined.
export function plata(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return '$' + n.toLocaleString('es-AR', { maximumFractionDigits: 0 });
}

// La duración se guarda en minutos porque es lo que necesita el cálculo, pero
// nadie piensa una clase en minutos: piensa "hora y media". Esto traduce el
// número a como se dice, para mostrarlo debajo del campo mientras se escribe.
// Devuelve null cuando no hay nada que traducir —vacío, cero, basura— y ahí
// la pantalla muestra su ayuda de siempre.
export function duracionEnPalabras(min: number | null | undefined): string | null {
  if (min === null || min === undefined || Number.isNaN(min) || min <= 0) return null;
  const horas = Math.floor(min / 60);
  const resto = min % 60;
  const minutos = (n: number) => `${n} ${n === 1 ? 'minuto' : 'minutos'}`;
  if (horas === 0) return minutos(resto);
  const h = horas === 1 ? '1 hora' : `${horas} horas`;
  if (resto === 0) return h;
  if (resto === 30) return `${h} y media`;
  return `${h} y ${minutos(resto)}`;
}
