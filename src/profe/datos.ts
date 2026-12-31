// ============================================================================
// Todo lo que la app del profesor le pide a la base, en un solo lugar.
//
// Tenerlo junto y separado de las pantallas sirve para poder contestar de un
// vistazo la pregunta que importa: "¿qué datos toca esta app?".
//
// SOBRE LA SEGURIDAD: ninguna de estas consultas filtra por profesor. El
// .eq('tenant_id', ...) que sí aparece está para saber QUÉ espacio estás
// mirando, no para protegerlo. De proteger se ocupa Row Level Security, del
// lado de Postgres. Si alguna vez una de estas consultas devuelve datos
// ajenos, el problema está en una migración, no acá.
// ============================================================================
import { supabase } from '../lib/supabase';
import { errorDeDatos } from '../comun/errores';
import { idUnico } from '../comun/id';
import {
  NOMBRE_DIA, hoyISO, mesSiguiente, diaYMes, diaLocal,
} from '../comun/fechas';

// Re-exportado para que las pantallas sigan pidiendo todo a datos.ts.
export * from '../comun/fechas';

export type Espacio = {
  id: string;
  name: string;
  avatar_url: string | null;
  plan: string;
  // Qué enseña (migración 0037). Son varias: el que da bachata también da
  // salsa. Vienen de tenant_disciplines, no de una columna del espacio.
  disciplinas: ActividadDelEspacio[];
};

// La actividad es del catálogo y es la misma para todos; la nota es del
// profesor y aclara el estilo (migración 0038). "Bachata" + "Influence".
export type ActividadDelEspacio = {
  slug: string;
  nota: string | null;
};

// Una entrada del catálogo: lo que llena el menú.
export type Disciplina = {
  slug: string;
  name: string;
  orden: number;
  // En qué familia cae (migración 0043). Es lo que arma el menú por grupos.
  grupo: string;
};

// Las familias del catálogo: "Baile social", "Artes marciales", "Música".
export type GrupoDeDisciplinas = {
  slug: string;
  name: string;
  orden: number;
};

// El catálogo entero, que son las dos listas y no una.
export type Catalogo = {
  grupos: GrupoDeDisciplinas[];
  disciplinas: Disciplina[];
};

export type Formato = 'cycle' | 'regular' | 'private';

export type Grupo = {
  id: string;
  name: string;
  format: Formato;
  discipline_slug: string | null;
  // El nombre, traído de una: así ninguna pantalla que solo lo muestra tiene
  // que cargarse el catálogo entero para traducir un slug.
  disciplina: { name: string } | null;
  level: string | null;
  capacity: number | null;
  start_date: string | null;
  end_date: string | null;
  status: 'active' | 'ended';
  // El día que se dejó de dar (migración 0054). Vacío mientras se da. No es end_date, que
  // es hasta cuándo dura una formación.
  ended_on: string | null;
  venue: string | null;
  address: string | null;
  // Los precios del grupo, uno por cada forma de pago. El descuento del mes
  // ya viene aplicado en price_per_period: es un precio, no un cálculo.
  price_per_session: number | null;
  price_per_period: number | null;
  price_one_time: number | null;
  // Migración 0032: la clase no pasa en una sala. El alumno ve el enlace y no
  // un mapa, y la base impide que convivan con una dirección.
  online: boolean;
  meeting_url: string | null;
  // El horario fijo, que desde la 0034 es una LISTA: un grupo puede juntarse
  // martes y jueves, con horas distintas. Lista vacía = sin horario fijo, y
  // entonces no se le genera nada solo.
  horarios: Horario[];
};

export type Horario = {
  id: string;
  weekday: number;
  start_time: string | null;
  duration_min: number | null;
  // Cuántas veces por mes se da este encuentro (migración 0036).
  // null = todas las semanas. 2 son el primer y el tercero del mes.
  por_mes: number | null;
};

// Lo mismo, sin el id: lo que manda el formulario.
export type DatosHorario = {
  weekday: number;
  start_time: string | null;
  duration_min: number | null;
  por_mes: number | null;
};

// Lo que cargan los formularios de alta y de edición de grupo.
export type DatosGrupo = {
  name: string;
  format: Formato;
  // De qué actividad es (migración 0039). Null = la de la escuela, que casi
  // siempre es una sola.
  discipline_slug: string | null;
  level: string | null;
  capacity: number | null;
  start_date: string | null;
  end_date: string | null;
  venue: string | null;
  address: string | null;
  price_per_session: number | null;
  price_per_period: number | null;
  price_one_time: number | null;
  // Migración 0032. Online y dirección no pueden convivir: lo impide un check
  // en la base, no solo el formulario.
  online: boolean;
  meeting_url: string | null;
  // El horario completo. Se manda entero y reemplaza al anterior: mandar "lo
  // que cambió" obligaría a la pantalla a llevar la cuenta de qué fila es cuál.
  horarios: DatosHorario[];
};

export type ModoCobro = 'per_session' | 'per_period' | 'one_time';

export type Inscripcion = {
  id: string;
  billing_mode: ModoCobro;
  status: string;
  // Las dos fechas del arreglo. Son imprescindibles: un mismo alumno puede
  // tener DOS inscripciones en el mismo grupo, una atrás de la otra, porque
  // cambiar de forma de pago es cerrar la de ahora y abrir otra el día 1
  // (migración 0017). Sin start_date no hay forma de saber cuál manda hoy.
  start_date: string | null;
  end_date: string | null;
  // Vacío mientras el alumno no eligió cómo paga (migración 0050).
  billing_chosen_at: string | null;
  // email, user_id e invite_rejected_at vienen para poder decirle al profe, en
  // la misma fila, en qué estado está ese alumno respecto del portal: sin
  // correo no hay forma de invitarlo, con user_id vacío todavía no aceptó, y
  // con invite_rejected_at dijo "no soy yo" — que casi siempre significa que
  // el correo está mal.
  alumno: {
    id: string;
    full_name: string;
    avatar_url: string | null;
    email: string | null;
    user_id: string | null;
    invite_rejected_at: string | null;
    // 'active' o 'inactive' (migración 0040). Inactivo es alguien que dejó la
    // escuela entera, no un grupo.
    status: string;
    paused_at: string | null;
  } | null;
};

export type Clase = {
  id: string;
  date: string;
  start_time: string | null;
  duration_min: number | null;
  title: string | null;
  recap: string | null;
  status: 'scheduled' | 'cancelled';
  // Vacíos significan "donde siempre", o sea el lugar del grupo.
  venue: string | null;
  address: string | null;
};

// Los espacios donde esta persona es parte del EQUIPO, no los que alcanza a ver.
//
// La diferencia importa y ya nos mordió una vez. Preguntarle a "tenants" qué
// espacios ve devuelve también la escuela donde alguien es ALUMNO: la 0005 le
// da ese permiso a propósito, porque el portal del alumno necesita saber de
// quién es su clase. Con esa pregunta, un alumno entraba a la app del profesor
// y veía su propia escuela puesta en un marco de profesor.
//
// Preguntándole a "tenant_members" la respuesta es la correcta: solo los
// espacios donde esta persona es dueña, profesora o asistente. Un alumno no
// es miembro de nada y recibe una lista vacía.
export async function traerEspacios(): Promise<Espacio[]> {
  const { data, error } = await supabase
    .from('tenant_members')
    .select('espacio:tenants(id, name, avatar_url, plan, disciplinas:tenant_disciplines(slug, nota))');
  if (error) throw new Error(errorDeDatos(error));
  const filas = (data ?? []) as unknown as { espacio: unknown }[];
  return filas
    .map((f) => f.espacio)
    .filter((e): e is Record<string, unknown> => e !== null && e !== undefined)
    .map(normalizarEspacio)
    .sort((a, b) => a.name.localeCompare(b.name));
}

const COLUMNAS_GRUPO =
  'id, name, format, discipline_slug, disciplina:disciplines(name), ' +
  'level, capacity, start_date, end_date, status, ended_on, venue, address, ' +
  'price_per_session, price_per_period, price_one_time, online, meeting_url, ' +
  'horarios:group_schedule(id, weekday, start_time, duration_min, por_mes)';

export async function traerGrupos(espacioId: string): Promise<Grupo[]> {
  const { data, error } = await supabase
    .from('groups')
    .select(COLUMNAS_GRUPO)
    .eq('tenant_id', espacioId)
    .order('name');
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []) as unknown as Grupo[];
}

// Trae las inscripciones del grupo y, de cada una, el nombre del alumno.
// El "alumno:students(...)" le pide a Supabase que traiga de una la ficha
// enlazada, en vez de hacer una consulta por alumno.
export async function traerInscripciones(grupoId: string): Promise<Inscripcion[]> {
  const { data, error } = await supabase
    .from('enrollments')
    .select(
      'id, billing_mode, billing_chosen_at, status, start_date, end_date, ' +
      'alumno:students(id, full_name, avatar_url, email, user_id, invite_rejected_at, status, paused_at)',
    )
    .eq('group_id', grupoId);
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []) as unknown as Inscripcion[];
}


// Cuánta gente cursa en cada grupo, para la lista de grupos. Cuenta personas y no
// inscripciones, con el mismo criterio que `porAlumno`: el número de acá y el de
// adentro del grupo tienen que ser el mismo.
export async function traerCuantosPorGrupo(espacioId: string): Promise<Map<string, number>> {
  const { data, error } = await supabase
    .from('enrollments')
    .select('group_id, student_id')
    .eq('tenant_id', espacioId)
    .eq('status', 'active');
  if (error) throw new Error(errorDeDatos(error));
  const gente = new Map<string, Set<string>>();
  for (const i of (data ?? []) as { group_id: string; student_id: string }[]) {
    gente.set(i.group_id, (gente.get(i.group_id) ?? new Set()).add(i.student_id));
  }
  return new Map([...gente].map(([grupo, quienes]) => [grupo, quienes.size]));
}

// ---------------------------------------------------------------------------
// UN ALUMNO, UNA FILA
//
// En la base un alumno puede tener VARIAS inscripciones en el mismo grupo, una
// atrás de la otra: cambiar de forma de pago es cerrar el arreglo de ahora a
// fin de mes y abrir otro el día 1 (migración 0017), y lo mismo pasa con quien
// se suma a mitad de mes. Eso está bien donde está —son dos arreglos de plata
// distintos y cada cargo tiene que saber de cuál viene— pero el profesor no ve
// arreglos: ve personas. Dos filas con el mismo nombre le hacen creer que
// anotó dos veces al mismo.
//
// Acá se traduce una cosa en la otra: se agrupa por alumno, se dice cuál es el
// arreglo que manda en la fecha pedida, y si hay otro esperando con una forma
// de pago distinta se devuelve aparte, para poder anunciar el cambio en vez de
// mostrarlo como un alumno duplicado.
// ---------------------------------------------------------------------------
export type AlumnoDelGrupo = {
  alumno: NonNullable<Inscripcion['alumno']>;
  tramos: Inscripcion[];
  vigente: Inscripcion;
  futuro: Inscripcion | null;
  activo: boolean;
};

export function porAlumno(inscripciones: Inscripcion[], enFecha: string): AlumnoDelGrupo[] {
  const porId = new Map<string, Inscripcion[]>();
  for (const i of inscripciones) {
    if (!i.alumno) continue;
    const previas = porId.get(i.alumno.id);
    if (previas) previas.push(i);
    else porId.set(i.alumno.id, [i]);
  }

  const gente: AlumnoDelGrupo[] = [];
  for (const tramos of porId.values()) {
    tramos.sort((a, b) => (a.start_date ?? '').localeCompare(b.start_date ?? ''));

    const corriendo = (t: Inscripcion) =>
      (t.start_date === null || t.start_date <= enFecha) &&
      (t.end_date === null || t.end_date >= enFecha);

    // El que manda. Si ninguno corre en esa fecha —porque el alumno se anotó
    // recién para el mes que viene— manda el primero que venga, que es lo que
    // efectivamente va a pasar con esa persona.
    const vigente =
      [...tramos].reverse().find((t) => t.status === 'active' && corriendo(t)) ??
      tramos.find((t) => t.status === 'active') ??
      tramos[tramos.length - 1];

    const futuro =
      tramos.find(
        (t) =>
          t.status === 'active' &&
          t.id !== vigente.id &&
          t.start_date !== null &&
          t.start_date > enFecha &&
          t.billing_mode !== vigente.billing_mode,
      ) ?? null;

    gente.push({
      alumno: vigente.alumno as NonNullable<Inscripcion['alumno']>,
      tramos,
      vigente,
      futuro,
      activo: tramos.some((t) => t.status === 'active'),
    });
  }

  return gente.sort((a, b) => a.alumno.full_name.localeCompare(b.alumno.full_name));
}

export async function traerClases(grupoId: string): Promise<Clase[]> {
  const { data, error } = await supabase
    .from('sessions')
    .select('id, date, start_time, duration_min, title, recap, status, venue, address')
    .eq('group_id', grupoId)
    .order('date', { ascending: false });
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []) as Clase[];
}

// ---------------------------------------------------------------------------
// Etiquetas: la base habla en inglés, la pantalla en castellano.
// ---------------------------------------------------------------------------
export const nombreFormato: Record<Formato, string> = {
  cycle: 'Formación',
  regular: 'Regular',
  private: 'Particular',
};

export const nombreCobro: Record<ModoCobro, string> = {
  per_session: 'por clase',
  per_period: 'por mes',
  one_time: 'pago único',
};


// ---------------------------------------------------------------------------
// ASISTENCIA
// ---------------------------------------------------------------------------
export type EstadoAsistencia = 'present' | 'absent' | 'excused';

export type Asistencia = {
  id: string;
  student_id: string;
  status: EstadoAsistencia;
};

export async function traerAsistencias(claseId: string): Promise<Asistencia[]> {
  const { data, error } = await supabase
    .from('attendance')
    .select('id, student_id, status')
    .eq('session_id', claseId);
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []) as Asistencia[];
}

// Marca (o corrige) la asistencia de uno o de varios alumnos en una clase. Varios de una,
// para "Los otros 4 faltaron": o quedan todos, o no queda ninguno.
//
// Es un "upsert": si ya existe la fila la pisa, si no la crea. Puede hacerlo
// porque la migración 0003 declara que no puede haber dos asistencias del
// mismo alumno en la misma clase — unique (session_id, student_id). Sin esa
// regla en la base, tocar dos veces dejaría dos filas contradictorias.
export async function marcarAsistencia(params: {
  espacioId: string;
  claseId: string;
  alumnos: string[];
  estado: EstadoAsistencia;
}): Promise<void> {
  const { error } = await supabase.from('attendance').upsert(
    params.alumnos.map((id) => ({
      tenant_id: params.espacioId,
      session_id: params.claseId,
      student_id: id,
      status: params.estado,
    })),
    { onConflict: 'session_id,student_id' },
  );
  if (error) throw new Error(errorDeDatos(error));
}

// ---------------------------------------------------------------------------
// ESTADO DE CUENTA — quién debe y cuánto
//
// Sale de la vista student_account de la migración 0004: suma los cargos
// vigentes, suma lo que se imputó de los pagos, y resta.
//
// Dos cosas para tener presentes al leer un saldo:
//
//   1. Un pago DECLARADO y todavía no confirmado no baja el saldo. Está bien
//      que sea así: hasta que no lo confirmás, no entró. Por eso más abajo se
//      traen aparte, para poder avisar "debe, pero hay algo esperándote".
//
//   2. Desde la 0021 la vista también conoce al alumno que pagó y todavía no
//      tiene ningún cargo — que es justo el que pagó por adelantado. Antes
//      salía de `charges` y ese caso no aparecía.
// ---------------------------------------------------------------------------
export type Cuenta = {
  student_id: string;
  total_cargos: number;
  // Lo que el alumno ENTREGÓ: la suma de sus pagos confirmados. No es lo mismo
  // que lo repartido entre cargos concretos, que es `total_imputado`.
  total_pagado: number;
  // Las dos caras de la misma resta, cada una recortada en cero (migración
  // 0022). Exactamente una de las dos puede ser distinta de cero: por eso un
  // alumno no puede figurar debiendo y con crédito a la vez.
  // `saldo` es lo VENCIDO. Un cargo que vence la semana que viene no cuenta
  // como deuda (migración 0031): reclamarle a alguien que está al día y tiene
  // la clase del jueves por delante es la forma más rápida de perderlo.
  saldo: number;
  por_vencer: number;
  a_favor: number;
};

// avatar_url viaja con el nombre en todos lados: desde que el alumno puede
// subirse una foto (migración 0027), una lista de alumnos sin caras es una
// lista peor. Es una columna más en consultas que ya se hacían.
export type Alumno = {
  id: string;
  full_name: string;
  avatar_url: string | null;
  status: string;
  // Desde cuándo está en pausa (migración 0056). Vacío, no lo está.
  paused_at: string | null;
};

export type PagoPendiente = {
  id: string;
  student_id: string;
  amount: number;
  paid_on: string | null;
  declared_at: string;
  note: string | null;
  receipt_url: string | null;
};

// Postgres devuelve los "numeric" con toda su precisión y a veces como texto.
// Los pasamos a número una sola vez, acá, y no en cada pantalla.
const num = (v: unknown): number => Number(v ?? 0);

// Los de la escuela, para elegir a quién anotar en un grupo.
//
// Solo los ACTIVOS (migración 0040). Alguien que dejó la escuela no tiene por
// qué aparecer en el menú de "elegí un alumno": si volvió, primero se lo
// marca como que volvió, y eso es una decisión, no un descuido en una lista.
export async function traerAlumnos(espacioId: string): Promise<Alumno[]> {
  const { data, error } = await supabase
    .from('students')
    .select('id, full_name, avatar_url, status, paused_at')
    .eq('tenant_id', espacioId)
    .eq('status', 'active')
    .order('full_name');
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []) as Alumno[];
}

// Y los de la escuela más los que ya se fueron, para todo lo que sea PLATA.
//
// Irse no borra una deuda ni un pago. Con la lista de arriba, el que dejaba la escuela
// debiendo desaparecía de "Te deben", y lo que había pagado quedaba en "Cobrado" a
// nombre de "Alumno". Quien la usa tiene que decir quién se fue: el `status` viene.
async function traerAlumnosDeSiempre(espacioId: string): Promise<Alumno[]> {
  const { data, error } = await supabase
    .from('students')
    .select('id, full_name, avatar_url, status, paused_at')
    .eq('tenant_id', espacioId)
    .order('full_name');
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []) as Alumno[];
}

export const dejoLaEscuela = (a: Alumno): boolean => a.status === 'inactive';

export async function traerCuentas(espacioId: string): Promise<Cuenta[]> {
  const { data, error } = await supabase
    .from('student_account')
    .select('student_id, total_cargos, total_pagado, saldo, por_vencer, a_favor')
    .eq('tenant_id', espacioId);
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []).map((c) => ({
    student_id: String((c as Record<string, unknown>).student_id),
    total_cargos: num((c as Record<string, unknown>).total_cargos),
    total_pagado: num((c as Record<string, unknown>).total_pagado),
    saldo: num((c as Record<string, unknown>).saldo),
    por_vencer: num((c as Record<string, unknown>).por_vencer),
    a_favor: num((c as Record<string, unknown>).a_favor),
  }));
}

export async function traerPagosPendientes(espacioId: string): Promise<PagoPendiente[]> {
  const { data, error } = await supabase
    .from('payments')
    .select('id, student_id, amount, paid_on, declared_at, note, receipt_url')
    .eq('tenant_id', espacioId)
    .eq('status', 'declared')
    .order('declared_at', { ascending: false });
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []).map((p) => {
    const r = p as Record<string, unknown>;
    return {
      id: String(r.id),
      student_id: String(r.student_id),
      amount: num(r.amount),
      paid_on: (r.paid_on as string) ?? null,
      declared_at: String(r.declared_at),
      note: (r.note as string) ?? null,
      receipt_url: (r.receipt_url as string) ?? null,
    };
  });
}

// Junta las tres cosas en una sola lista lista para mostrar.
// El cruce se hace acá y no en la base porque la vista student_account no
// trae el nombre del alumno, y agregarlo pedía una migración nueva para algo
// que con esta cantidad de alumnos se resuelve en el navegador sin costo.
export type FilaDeuda = {
  alumno: Alumno;
  saldo: number;
  pendiente: number;
  aFavor: number;
};

export async function traerDeudas(espacioId: string): Promise<FilaDeuda[]> {
  const [alumnos, cuentas, pagos] = await Promise.all([
    traerAlumnosDeSiempre(espacioId),
    traerCuentas(espacioId),
    traerPagosPendientes(espacioId),
  ]);

  const saldoPorAlumno = new Map(cuentas.map((c) => [c.student_id, c.saldo]));
  const aFavorPorAlumno = new Map(cuentas.map((c) => [c.student_id, c.a_favor]));
  const pendientePorAlumno = new Map<string, number>();
  pagos.forEach((p) => {
    pendientePorAlumno.set(p.student_id, (pendientePorAlumno.get(p.student_id) ?? 0) + p.amount);
  });

  return alumnos.map((a) => ({
    alumno: a,
    saldo: saldoPorAlumno.get(a.id) ?? 0,
    pendiente: pendientePorAlumno.get(a.id) ?? 0,
    aFavor: aFavorPorAlumno.get(a.id) ?? 0,
  }));
}

// ---------------------------------------------------------------------------
// LOS CARGOS QUE SE DEBEN, UNO POR UNO
//
// `traerDeudas` contesta CUÁNTO debe cada alumno. No contesta desde cuándo ni
// por qué, y esas dos son las que el profesor necesita antes de reclamar: no
// es lo mismo alguien que se atrasó con la cuota de este mes que alguien que
// viene arrastrando desde septiembre. A uno se le manda un recordatorio; con
// el otro hay que sentarse a hablar.
//
// Sin fecha de vencimiento cuenta como vencido, la misma frontera que usa la
// vista de la 0031: un cargo que nadie fechó se debe ahora.
// ---------------------------------------------------------------------------
export type CargoVencido = {
  id: string;
  student_id: string;
  concept: string;
  amount: number;
  due_date: string | null;
  falta: number;
};

export async function traerCargosVencidos(espacioId: string): Promise<CargoVencido[]> {
  const hoy = hoyISO();
  const { data, error } = await supabase
    .from('charges')
    .select('id, student_id, concept, amount, due_date, imputaciones:payment_allocations(amount)')
    .eq('tenant_id', espacioId)
    .eq('status', 'active')
    .or(`due_date.is.null,due_date.lte.${hoy}`)
    .order('due_date', { nullsFirst: true });
  if (error) throw new Error(errorDeDatos(error));

  return (data ?? [])
    .map((c) => {
      const r = c as Record<string, unknown>;
      const imputaciones = (r.imputaciones ?? []) as { amount: unknown }[];
      const cubierto = imputaciones.reduce((s, i) => s + num(i.amount), 0);
      const monto = num(r.amount);
      return {
        id: String(r.id),
        student_id: String(r.student_id),
        concept: String(r.concept),
        amount: monto,
        due_date: (r.due_date as string) ?? null,
        falta: Math.max(monto - cubierto, 0),
      };
    })
    .filter((c) => c.falta > 0);
}

// ---------------------------------------------------------------------------
// CONFIRMAR UN PAGO — el corazón de la conciliación
// ---------------------------------------------------------------------------
export type PagoPorConfirmar = PagoPendiente & {
  alumno: string;
  foto: string | null;
  enlace: string | null;
};

export async function traerPagosPorConfirmar(espacioId: string): Promise<PagoPorConfirmar[]> {
  const [pagos, alumnos] = await Promise.all([
    traerPagosPendientes(espacioId),
    traerAlumnosDeSiempre(espacioId),
  ]);
  const nombre = new Map(alumnos.map((a) => [a.id, a.full_name]));
  const foto = new Map(alumnos.map((a) => [a.id, a.avatar_url]));

  // Los enlaces a los comprobantes se resuelven acá, al traer la lista, y no
  // al tocar "ver": si se pidieran al hacer clic, el navegador bloquearía la
  // ventana por abrirse después de una espera. Son pocos pagos por confirmar.
  return Promise.all(
    pagos.map(async (p) => ({
      ...p,
      alumno: nombre.get(p.student_id) ?? 'Alumno',
      foto: foto.get(p.student_id) ?? null,
      enlace: p.receipt_url ? await enlaceComprobante(p.receipt_url).catch(() => null) : null,
    })),
  );
}

export type ResultadoConfirmacion = { imputado: number; sinImputar: number };

// Llama a la función confirmar_pago de la migración 0006.
//
// Toda la lógica vive en la base a propósito: confirmar es cambiar el estado
// del pago Y repartirlo entre los cargos abiertos, y esos dos pasos tienen que
// pasar juntos o no pasar. Desde acá es un solo llamado que no se puede
// cortar por la mitad.
export async function confirmarPago(pagoId: string): Promise<ResultadoConfirmacion> {
  const { data, error } = await supabase.rpc('confirmar_pago', { p_pago_id: pagoId });
  if (error) throw new Error(errorDeDatos(error));
  const fila = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
  return {
    imputado: num(fila?.imputado),
    sinImputar: num(fila?.sin_imputar),
  };
}

// ---------------------------------------------------------------------------
// ME PAGÓ  (migración 0052)
//
// El pago que anota el profe: ya viene confirmado y se reparte solo entre lo que ese
// alumno debe, del cobro más viejo al más nuevo.
// ---------------------------------------------------------------------------
export type MetodoDePago = 'cash' | 'transfer';

export async function anotarPago(
  alumnoId: string, monto: number, dia: string, metodo: MetodoDePago,
): Promise<ResultadoConfirmacion> {
  const { data, error } = await supabase.rpc('anotar_pago', {
    p_student_id: alumnoId,
    p_monto: monto,
    p_fecha: dia,
    p_metodo: metodo,
  });
  if (error) throw new Error(errorDeDatos(error));
  const fila = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
  return {
    imputado: num(fila?.imputado),
    sinImputar: num(fila?.sin_imputar),
  };
}

// Sólo los que anotó el profe. La base rechaza borrar uno que avisó el alumno.
export async function borrarPagoAnotado(pagoId: string): Promise<void> {
  const { error } = await supabase.rpc('borrar_pago_anotado', { p_pago_id: pagoId });
  if (error) throw new Error(errorDeDatos(error));
}

// Lo que hay que saber de UN alumno para anotarle un pago.
export async function traerCuentaDe(alumnoId: string): Promise<{
  saldo: number; porVencer: number; pendiente: number;
}> {
  const [cuenta, avisos] = await Promise.all([
    supabase.from('student_account').select('saldo, por_vencer').eq('student_id', alumnoId).maybeSingle(),
    supabase.from('payments').select('amount').eq('student_id', alumnoId).eq('status', 'declared'),
  ]);
  if (cuenta.error) throw new Error(errorDeDatos(cuenta.error));
  if (avisos.error) throw new Error(errorDeDatos(avisos.error));
  const c = cuenta.data as Record<string, unknown> | null;
  return {
    saldo: num(c?.saldo),
    porVencer: num(c?.por_vencer),
    pendiente: ((avisos.data ?? []) as { amount: unknown }[]).reduce((s, p) => s + num(p.amount), 0),
  };
}

// Rechazar es un solo paso, así que va directo: no hace falta una función.
// El .eq('status','declared') es una red: si el pago ya se confirmó mientras
// mirabas la pantalla, esto no lo toca en vez de pisarlo.
export async function rechazarPago(pagoId: string): Promise<void> {
  const { error } = await supabase
    .from('payments')
    .update({ status: 'rejected' })
    .eq('id', pagoId)
    .eq('status', 'declared');
  if (error) throw new Error(errorDeDatos(error));
}

// ---------------------------------------------------------------------------
// ALTAS — crear grupo, anotar alumno, inscribirlo
//
// El tenant_id se manda explícito en cada alta. No es opcional: las tablas lo
// exigen, y la regla de RLS lo compara contra tus espacios. Si mandaras el de
// otro profesor, la base rechazaría la escritura.
// ---------------------------------------------------------------------------
// El horario vive en otra tabla desde la 0034, así que guardar un grupo son
// dos escrituras. Se reemplaza entero —borrar y volver a poner— en vez de
// comparar qué fila cambió: con tres encuentros semanales, llevar la cuenta de
// cuál es cuál es más código y más formas de equivocarse que escribir tres
// filas de nuevo.
async function guardarHorarios(
  espacioId: string,
  grupoId: string,
  horarios: DatosHorario[],
): Promise<void> {
  const { error: borrado } = await supabase
    .from('group_schedule')
    .delete()
    .eq('group_id', grupoId);
  if (borrado) throw new Error(errorDeDatos(borrado));

  if (horarios.length === 0) return;

  const { error } = await supabase
    .from('group_schedule')
    .insert(horarios.map((h) => ({ tenant_id: espacioId, group_id: grupoId, ...h })));
  if (error) throw new Error(errorDeDatos(error));
}

async function traerGrupo(grupoId: string): Promise<Grupo> {
  const { data, error } = await supabase
    .from('groups')
    .select(COLUMNAS_GRUPO)
    .eq('id', grupoId)
    .single();
  if (error) throw new Error(errorDeDatos(error));
  return data as unknown as Grupo;
}

export async function crearGrupo(espacioId: string, datos: DatosGrupo): Promise<Grupo> {
  const { horarios, ...delGrupo } = datos;
  const { data, error } = await supabase
    .from('groups')
    .insert({ tenant_id: espacioId, ...delGrupo })
    .select('id')
    .single();
  if (error) throw new Error(errorDeDatos(error));
  const id = String((data as Record<string, unknown>).id);
  await guardarHorarios(espacioId, id, horarios);
  return traerGrupo(id);
}

export async function editarGrupo(grupoId: string, datos: DatosGrupo): Promise<Grupo> {
  const { horarios, ...delGrupo } = datos;
  const { data, error } = await supabase
    .from('groups')
    .update(delGrupo)
    .eq('id', grupoId)
    .select('tenant_id')
    .single();
  if (error) throw new Error(errorDeDatos(error));
  await guardarHorarios(
    String((data as Record<string, unknown>).tenant_id),
    grupoId,
    horarios,
  );
  return traerGrupo(grupoId);
}

// ---------------------------------------------------------------------------
// DEJAR DE DAR UN GRUPO  (migración 0054)
//
// Va por una función de la base: borra las clases que venían, cancela sus cobros y
// devuelve lo que alguien hubiera pagado de más, todo junto o nada.
//
// Los alumnos no se tocan. Siguen en el grupo, y por eso conservan lo que vieron.
// ---------------------------------------------------------------------------
export async function dejarDeDar(grupoId: string): Promise<Grupo> {
  const { error } = await supabase.rpc('dejar_de_dar_el_grupo', {
    p_grupo_id: grupoId,
    // El día de acá. Para la base, a las diez de la noche ya es mañana.
    p_hoy: hoyISO(),
  });
  if (error) throw new Error(errorDeDatos(error));
  return traerGrupo(grupoId);
}

export async function volverADar(grupoId: string): Promise<Grupo> {
  const { error } = await supabase.rpc('volver_a_dar_el_grupo', { p_grupo_id: grupoId });
  if (error) throw new Error(errorDeDatos(error));
  return traerGrupo(grupoId);
}

// Desde cuándo no se da más, por lo que haya pasado primero: el profe lo dejó, o la
// formación llegó a su fecha. Vacío si se sigue dando.
export function noSeDaDesde(g: Grupo, hoy: string): string | null {
  const termino = g.format === 'cycle' && g.end_date !== null && g.end_date < hoy ? g.end_date : null;
  if (g.ended_on && termino) return g.ended_on < termino ? g.ended_on : termino;
  return g.ended_on ?? termino;
}

export async function crearAlumno(
  espacioId: string,
  datos: { full_name: string; email: string | null },
): Promise<Alumno> {
  const { data, error } = await supabase
    .from('students')
    .insert({ tenant_id: espacioId, ...datos })
    .select('id, full_name, avatar_url, status, paused_at')
    .single();
  if (error) throw new Error(errorDeDatos(error));
  return data as Alumno;
}

// ¿Ya hay alguien con este correo en la escuela? El profe carga sólo el correo, así
// que es fácil que vuelva a escribir el de uno que ya tiene. Sin mirar, esa persona
// quedaba con dos fichas: dos cuentas, dos deudas, y ninguna completa.
//
// Se compara acá y no con `ilike`: un guión bajo, que en un correo es de lo más
// común, para `ilike` quiere decir "cualquier letra".
export async function buscarPorCorreo(espacioId: string, correo: string): Promise<{
  id: string; full_name: string; status: string; user_id: string | null;
} | null> {
  const { data, error } = await supabase
    .from('students')
    .select('id, full_name, email, status, user_id')
    .eq('tenant_id', espacioId);
  if (error) throw new Error(errorDeDatos(error));
  const buscado = correo.trim().toLowerCase();
  const iguales = ((data ?? []) as {
    id: string; full_name: string; email: string | null; status: string; user_id: string | null;
  }[]).filter((a) => a.email?.trim().toLowerCase() === buscado);
  return iguales.find((a) => a.status === 'active') ?? iguales[0] ?? null;
}

// Cuando el profe no pone un nombre, la ficha guarda el correo en su lugar: es lo que
// se lee en la lista y en la asistencia hasta que el alumno acepta y pone el suyo.
export const sinNombre = (a: { full_name: string; email: string | null }): boolean =>
  a.full_name.trim().toLowerCase() === (a.email ?? '').trim().toLowerCase();

// Inscribir decide con qué forma de pago ARRANCA ese alumno en ese grupo. La que
// queda la elige él al aceptar (migración 0050). Por eso el modo de cobro vive acá y
// no en el grupo: en el mismo grupo puede haber uno pagando por clase y otro el mes.
export async function inscribir(
  espacioId: string,
  datos: {
    group_id: string;
    student_id: string;
    billing_mode: ModoCobro;
    start_date?: string;         // sin esto, hoy
  },
): Promise<void> {
  const { error } = await supabase
    .from('enrollments')
    .insert({ tenant_id: espacioId, ...datos });
  if (error) throw new Error(errorDeDatos(error));
}

// ---------------------------------------------------------------------------
// CLASES — cargar una, y escribir su recap
//
// El recap se guarda aparte de la creación porque se escribe en otro momento:
// la clase se carga antes (o al empezar), y lo que se vio se anota al final.
// ---------------------------------------------------------------------------
export async function crearClase(
  espacioId: string,
  datos: {
    group_id: string;
    date: string;
    start_time: string | null;
    duration_min: number | null;
    title: string | null;
    venue: string | null;
    address: string | null;
  },
): Promise<Clase> {
  const { data, error } = await supabase
    .from('sessions')
    .insert({ tenant_id: espacioId, ...datos })
    .select('id, date, start_time, duration_min, title, recap, status, venue, address')
    .single();
  if (error) throw new Error(errorDeDatos(error));
  return data as Clase;
}

export async function guardarRecap(claseId: string, recap: string): Promise<void> {
  const { error } = await supabase
    .from('sessions')
    .update({ recap: recap.trim() || null })
    .eq('id', claseId);
  if (error) throw new Error(errorDeDatos(error));
}

// ---------------------------------------------------------------------------
// CREAR UN ESPACIO
//
// Va por la función create_tenant de la migración 0001 y no por un insert
// común, porque crear el espacio y dejarte como dueño tienen que pasar juntos.
// De hecho la tabla tenants no tiene regla de INSERT: esta función es la única
// puerta, justamente para que no pueda quedar un espacio sin dueño.
// ---------------------------------------------------------------------------
export async function crearEspacio(nombre: string): Promise<string> {
  const { data, error } = await supabase.rpc('create_tenant', {
    p_name: nombre,
  });
  if (error) throw new Error(errorDeDatos(error));
  return String(data);
}

// ¿Esta persona es alumno de alguien?
//
// Sirve para saber quién está parado del otro lado de la pantalla cuando no
// tiene ningún espacio. Sin espacios puede ser dos cosas muy distintas: un
// profesor nuevo que se está registrando, o un alumno que entró por la puerta
// equivocada. A uno hay que ofrecerle crear su espacio; al otro no.
//
// No son categorías excluyentes: un profesor puede ser alumno de otro. Por eso
// esto decide qué se OFRECE, no qué se permite.
export async function soyAlumnoDeAlguien(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('students')
    .select('id')
    .eq('user_id', userId)
    .limit(1);
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []).length > 0;
}

// ---------------------------------------------------------------------------
// EDITAR Y CANCELAR UNA CLASE
// ---------------------------------------------------------------------------
export async function editarClase(
  claseId: string,
  datos: {
    date: string;
    start_time: string | null;
    duration_min: number | null;
    title: string | null;
    venue: string | null;
    address: string | null;
  },
): Promise<void> {
  const { error } = await supabase.from('sessions').update(datos).eq('id', claseId);
  if (error) throw new Error(errorDeDatos(error));
}

// Un taller de un solo día empieza y termina el día de su clase. Si la clase se mueve
// desde la clase, el grupo la sigue: si no, la tarjeta mostraba el día viejo, y al
// guardar el grupo por cualquier otra cosa la clase volvía a esa fecha.
export const esDeUnSoloDia = (
  g: { format: Formato; start_date: string | null; end_date: string | null },
) => g.format === 'cycle' && g.start_date !== null && g.start_date === g.end_date;

export async function moverDeDia(grupoId: string, dia: string): Promise<Grupo> {
  const { error } = await supabase
    .from('groups')
    .update({ start_date: dia, end_date: dia })
    .eq('id', grupoId);
  if (error) throw new Error(errorDeDatos(error));
  return traerGrupo(grupoId);
}

// Cancelar no borra: la clase estaba anunciada, y de ella cuelgan asistencias
// y cargos. Se marca, y se puede volver atrás.
export async function cambiarEstadoClase(
  claseId: string,
  estado: 'scheduled' | 'cancelled',
): Promise<void> {
  const { error } = await supabase
    .from('sessions')
    .update({ status: estado })
    .eq('id', claseId);
  if (error) throw new Error(errorDeDatos(error));
}

// ---------------------------------------------------------------------------
// EL LUGAR
//
// Guardamos la dirección en texto y el link al mapa lo armamos acá. Un link
// pegado se rompe y caduca; una dirección escrita sirve para siempre.
// ---------------------------------------------------------------------------
export function linkMapa(direccion: string): string {
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(direccion);
}

// Dónde es realmente una clase: lo suyo si lo tiene, y si no lo del grupo.
export function lugarDe(clase: Clase, grupo: Grupo): { venue: string | null; address: string | null } {
  const propio = clase.venue || clase.address;
  return propio
    ? { venue: clase.venue, address: clase.address }
    : { venue: grupo.venue, address: grupo.address };
}

export async function crearClases(
  espacioId: string,
  filas: {
    group_id: string;
    date: string;
    start_time: string | null;
    duration_min: number | null;
    title: string | null;
  }[],
): Promise<number> {
  if (filas.length === 0) return 0;
  const { error } = await supabase
    .from('sessions')
    .insert(filas.map((f) => ({ tenant_id: espacioId, ...f })));
  if (error) throw new Error(errorDeDatos(error));
  return filas.length;
}

// ---------------------------------------------------------------------------
// EL HORARIO FIJO EN ACCIÓN
//
// Un grupo con horario fijo no necesita que nadie le cargue las clases todos
// los meses: se mantienen creadas hasta fin del mes que viene.
//
// La regla de qué falta crear NO está acá: vive en la base, en
// asegurar_clases() (migración 0018). La app solo la pide. El motivo es que la
// misma regla la corre una tarea programada todos los meses, sin navegador de
// por medio, y una regla que se ejecuta desde dos lados tiene que estar escrita
// en uno solo.
//
// Devuelve las fechas que creó, para poder decirle al profe qué apareció.
// ---------------------------------------------------------------------------
export async function asegurarClases(grupoId: string): Promise<string[]> {
  const { data, error } = await supabase.rpc('asegurar_clases', { p_grupo_id: grupoId });
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []) as string[];
}

// "martes 20:00" — el horario fijo del grupo, listo para mostrar.
// "martes 20:00" o "martes 20:00 · jueves 19:00". Vacío si no tiene horario
// fijo, que es lo que distingue un grupo que se mantiene solo de uno que hay
// que cargar a mano.
export function horarioDe(g: Grupo): string | null {
  const hs = [...(g.horarios ?? [])].sort(
    (a, b) => a.weekday - b.weekday || (a.start_time ?? '').localeCompare(b.start_time ?? ''),
  );
  if (hs.length === 0) return null;
  return hs
    .map((h) =>
      NOMBRE_DIA[h.weekday]
      + (h.start_time ? ` ${h.start_time.slice(0, 5)}` : '')
      // "todas las semanas" no se dice: es lo normal y ensuciaría cada línea.
      // Lo que hay que decir es cuando NO es todas.
      + (h.por_mes ? ` (${h.por_mes}/mes)` : ''))
    .join(' · ');
}

// La primera hora del horario, para precargar el formulario de una clase
// suelta. Con dos días distintos hay que elegir una, y la primera es tan
// buena como cualquiera — el profesor la corrige en el mismo formulario.
export function primerHorario(g: Grupo): Horario | null {
  const hs = [...(g.horarios ?? [])].sort(
    (a, b) => a.weekday - b.weekday || (a.start_time ?? '').localeCompare(b.start_time ?? ''),
  );
  return hs[0] ?? null;
}

// ---------------------------------------------------------------------------
// SACAR A UN ALUMNO DE UN GRUPO
//
// Son dos cosas distintas y conviene no confundirlas:
//
//   DAR DE BAJA — el alumno cursó y se fue. La inscripción existió: hubo
//   clases, asistencias y seguramente cargos. Se marca terminada y se le pone
//   fecha de salida. Deja de aparecer para tomar asistencia, pero su historia
//   y lo que deba siguen enteros.
//
//   QUITAR — fue un error de carga, nunca pasó nada. Ahí sí se borra.
//
// La regla que separa una de otra no es la intención sino el rastro: si de esa
// inscripción cuelga aunque sea un cargo, no se borra. Borrarla dejaría cargos
// sin de dónde venir y el estado de cuenta sin explicación.
// ---------------------------------------------------------------------------
// Las tres trabajan sobre TODOS los tramos del alumno en ese grupo, no sobre
// uno. Dar de baja a alguien que tenía la cuota arrancando el 1 y cerrarle
// solo el tramo de este mes lo haría reaparecer en noviembre como si nada.
export async function darDeBaja(tramos: Inscripcion[], hasta: string): Promise<void> {
  for (const t of tramos) {
    if (t.status !== 'active') continue;

    // Un arreglo que todavía no arrancó no se "termina": nunca pasó. Si no
    // dejó ningún cargo se borra. Si dejó alguno, se le pone fin antes del
    // comienzo, que es como la base dice "esto no corre": asegurar_cargos
    // ignora toda inscripción con end_date anterior a hoy.
    if (t.start_date !== null && t.start_date > hasta) {
      const cargos = await cargosDeLaInscripcion(t.id);
      if (cargos === 0) {
        const { error } = await supabase.from('enrollments').delete().eq('id', t.id);
        if (error) throw new Error(errorDeDatos(error));
        continue;
      }
    }

    const { error } = await supabase
      .from('enrollments')
      .update({ status: 'ended', end_date: hasta })
      .eq('id', t.id);
    if (error) throw new Error(errorDeDatos(error));
  }
}

// ---------------------------------------------------------------------------
// DEJAR LA ESCUELA, NO UN GRUPO  (migración 0040)
//
// Va por una función de la base y no por un update, y el motivo importa: desde
// la 0023 el profesor solo puede modificar una ficha que nadie reclamó. Esa
// regla es correcta —el nombre y la foto son de la persona— pero el ESTADO no
// es parte de la identidad del alumno: es la relación de la escuela con él.
// La función separa las dos cosas y deja cambiar el estado y nada más.
//
// Devuelve cuántas inscripciones cerró, para poder decirlo.
// ---------------------------------------------------------------------------
export async function dejarLaEscuela(alumnoId: string): Promise<number> {
  const { data, error } = await supabase.rpc('dejar_la_escuela', { p_alumno: alumnoId });
  if (error) throw new Error(errorDeDatos(error));
  return Number(data ?? 0);
}

export async function volverALaEscuela(alumnoId: string): Promise<void> {
  const { error } = await supabase.rpc('volver_a_la_escuela', { p_alumno: alumnoId });
  if (error) throw new Error(errorDeDatos(error));
}

// ---------------------------------------------------------------------------
// PAUSAR, QUE NO ES IRSE  (migración 0056)
//
// Sigue en la escuela y en sus grupos, y no se le cobra nada nuevo. Las dos mandan la zona
// horaria: la base tiene que saber qué clases ya empezaron, y vive en otra hora.
// ---------------------------------------------------------------------------
const zona = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export async function pausarAlumno(alumnoId: string): Promise<void> {
  const { error } = await supabase.rpc('pausar_alumno', { p_alumno: alumnoId, p_zona: zona() });
  if (error) throw new Error(errorDeDatos(error));
}

export async function reanudarAlumno(alumnoId: string): Promise<void> {
  const { error } = await supabase.rpc('reanudar_alumno', { p_alumno: alumnoId, p_zona: zona() });
  if (error) throw new Error(errorDeDatos(error));
}

// LOS QUE YA PUEDEN VOLVER: están en pausa, no deben nada y pagaron algo desde que se los
// pausó. Sin eso último entraría también el que se pausó por un viaje, y de ese no hay nada
// que avisar.
export async function traerListosParaVolver(espacioId: string): Promise<Alumno[]> {
  const { data, error } = await supabase
    .from('students')
    .select('id, full_name, avatar_url, status, paused_at')
    .eq('tenant_id', espacioId)
    .eq('status', 'active')
    .not('paused_at', 'is', null)
    .order('full_name');
  if (error) throw new Error(errorDeDatos(error));
  const pausados = (data ?? []) as Alumno[];
  if (pausados.length === 0) return [];

  const [cuentas, pagos] = await Promise.all([
    traerCuentas(espacioId),
    supabase
      .from('payments')
      .select('student_id, confirmed_at')
      .eq('status', 'confirmed')
      .in('student_id', pausados.map((a) => a.id)),
  ]);
  if (pagos.error) throw new Error(errorDeDatos(pagos.error));

  return pausados.filter((a) =>
    !cuentas.some((c) => c.student_id === a.id && c.saldo > 0)
    && ((pagos.data ?? []) as { student_id: string; confirmed_at: string | null }[]).some((p) =>
      p.student_id === a.id && p.confirmed_at !== null
      && new Date(p.confirmed_at) >= new Date(a.paused_at!)));
}

// Se reabre UNO solo: el último. Dar de baja borró o cerró los tramos que
// venían después y no guardamos qué fecha de fin tenía cada uno antes, así que
// revivirlos a todos dejaría dos arreglos abiertos a la vez sobre el mismo
// alumno. Vuelve con la forma de pago del último tramo que tuvo; si quería
// otra, la elige de nuevo desde su app.
export async function volverAAnotar(tramos: Inscripcion[]): Promise<void> {
  const ordenados = [...tramos].sort((a, b) =>
    (a.start_date ?? '').localeCompare(b.start_date ?? ''),
  );
  const ultimo = ordenados[ordenados.length - 1];
  if (!ultimo) return;
  const { error } = await supabase
    .from('enrollments')
    .update({ status: 'active', end_date: null })
    .eq('id', ultimo.id);
  if (error) throw new Error(errorDeDatos(error));
}

export async function cargosDeLaInscripcion(inscripcionId: string): Promise<number> {
  const { count, error } = await supabase
    .from('charges')
    .select('id', { count: 'exact', head: true })
    .eq('enrollment_id', inscripcionId);
  if (error) throw new Error(errorDeDatos(error));
  return count ?? 0;
}

export async function quitarInscripcion(tramos: Inscripcion[]): Promise<void> {
  let cargos = 0;
  for (const t of tramos) cargos += await cargosDeLaInscripcion(t.id);
  if (cargos > 0) {
    throw new Error(
      `Ya tiene ${cargos} ${cargos === 1 ? 'cobro' : 'cobros'} en este grupo: ` +
      'no se puede quitar, sólo dar de baja.',
    );
  }
  const { error } = await supabase
    .from('enrollments')
    .delete()
    .in('id', tramos.map((t) => t.id));
  if (error) throw new Error(errorDeDatos(error));
}

// ---------------------------------------------------------------------------
// CARGOS — lo que un alumno debe
//
// Todo cargo nace enlazado a una inscripción. No es un detalle: la inscripción
// es lo que dice de qué grupo viene esa deuda y cómo paga ese alumno. Un cargo
// suelto, sin inscripción, es una deuda sin explicación.
//
// Y nacen solos: los crea asegurar_cargos(), en la base. La app no escribe ninguno.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// CUÁNTO PAGA UN ALUMNO
//
// El precio es del GRUPO, no de la persona. Lo que elige cada alumno es cómo
// paga —por clase, o el mes con descuento— y de ahí sale cuál de los precios
// del grupo le corresponde.
//
// No hay precio por alumno: la columna que lo permitía se eliminó en la 0011.
// Si algún día hace falta una beca o un canje, va a ser una decisión explícita
// y no una columna suelta esperando que alguien la use mal.
// ---------------------------------------------------------------------------
export function precioDelGrupo(grupo: Grupo, modo: ModoCobro): number | null {
  if (modo === 'per_session') return grupo.price_per_session;
  if (modo === 'per_period') return grupo.price_per_period;
  return grupo.price_one_time;
}

// Las formas que el grupo puede cobrar de verdad: las que tienen precio. La primera es
// con la que arranca el alumno, y por eso "por clase" va antes: es la única que se
// puede cobrar sin preguntarle, porque se paga lo que se tomó.
export function formasDelGrupo(grupo: Grupo): ModoCobro[] {
  return (['per_session', 'per_period', 'one_time'] as ModoCobro[])
    .filter((m) => precioDelGrupo(grupo, m) !== null);
}

export function precioDe(grupo: Grupo, inscripcion: Inscripcion): number | null {
  return precioDelGrupo(grupo, inscripcion.billing_mode);
}

// ---------------------------------------------------------------------------
// LA REGLA: toda inscripción activa tiene un cargo pendiente por lo que viene.
//
// Llama a la función asegurar_cargos de la 0011. Se puede llamar mil veces
// seguidas sin que pase nada: si el cargo ya está, no hace nada. Por eso la
// app la llama al abrir el grupo y al anotar a alguien, sin miedo a duplicar.
//
// Devuelve cuántos cargos creó, para poder avisarlo en pantalla en vez de
// generar deuda a escondidas.
// ---------------------------------------------------------------------------
export async function asegurarCargos(grupoId: string): Promise<number> {
  const { data, error } = await supabase.rpc('asegurar_cargos', { p_grupo_id: grupoId });
  if (error) throw new Error(errorDeDatos(error));
  return Number(data ?? 0);
}

// ---------------------------------------------------------------------------
// PONER CÓMO PAGA EL QUE NO ENTRÓ  (migración 0051)
//
// Sólo mientras no aceptó la invitación: la base lo rechaza después. Va por una función
// y no por un update porque cambiar de forma mueve cobros —los que ya no corresponden
// se cancelan, lo pagado queda a favor— y eso no se puede hacer a medias.
// ---------------------------------------------------------------------------
export async function ponerFormaDePago(
  grupoId: string, alumnoId: string, modo: ModoCobro,
): Promise<void> {
  const { error } = await supabase.rpc('poner_forma_de_pago', {
    p_grupo_id: grupoId,
    p_student_id: alumnoId,
    p_modo: modo,
  });
  if (error) throw new Error(errorDeDatos(error));
}

// Desde qué mes valdría la cuota, si se la elige hoy. Es la misma regla que
// desde_cuando_la_cuota() en la base, que es la que manda: esto es para poder decirlo
// antes de tocar el botón. Vacío quiere decir "desde este mes".
export function mesQueArrancaLaCuota(clases: Clase[]): string | null {
  const hoy = hoyISO();
  const mes = hoy.slice(0, 7);
  const enPie = clases.filter((c) => c.status === 'scheduled');
  if (enPie.some((c) => c.date.slice(0, 7) === mes && c.date < hoy)) return mesSiguiente(mes);
  const proxima = enPie.map((c) => c.date).filter((d) => d >= hoy).sort()[0];
  return proxima && proxima.slice(0, 7) > mes ? proxima.slice(0, 7) : null;
}

// ---------------------------------------------------------------------------
// Abrir el comprobante que mandó un alumno.
//
// El depósito es privado, así que la ruta guardada no se puede poner en un
// enlace: hay que pedirle a Supabase una dirección temporal. Dura diez
// minutos, que alcanza para mirarla y no para que quede dando vueltas en el
// historial del navegador para siempre.
// ---------------------------------------------------------------------------
export async function enlaceComprobante(ruta: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('comprobantes')
    .createSignedUrl(ruta, 60 * 10);
  if (error) throw new Error(errorDeDatos(error));
  return data.signedUrl;
}

// ---------------------------------------------------------------------------
// LA FICHA DEL ALUMNO
//
// La ficha es de la escuela, no del grupo: el mismo alumno puede estar en dos
// grupos y su ficha es una sola. Por eso se edita entera y desde cualquier
// lado donde aparezca.
//
// El profesor edita SOLO lo que es suyo: con qué nombre lo anotó en su lista,
// y a qué correo lo invita. El teléfono y el documento son datos de la persona
// y los edita la persona — hoy no se piden en ningún lado, porque además no se
// usaban para nada.
//
// NO se edita "notes", aunque la columna exista desde la 0003. La política de
// la 0005 le deja al alumno leer su propia ficha, y RLS protege FILAS, no
// columnas: todo lo que esté en esa fila el alumno lo puede leer con la
// consola del navegador abierta. Una nota privada del profesor necesita su
// propia tabla, con su propia regla. Mientras no exista esa tabla, no hay
// notas: un campo que promete privacidad sin tenerla es peor que no tenerlo.
// ---------------------------------------------------------------------------
export type FichaAlumno = {
  id: string;
  full_name: string;
  email: string | null;
  user_id: string | null;
};

export type DatosFicha = {
  full_name: string;
  email: string | null;
  // Se manda en null solo cuando el profesor CORRIGIÓ el correo: ahí la
  // invitación vuelve a estar en juego. Si solo cambió el nombre, el "no soy
  // yo" de la persona sigue valiendo — deshacerlo sería volver a preguntarle
  // algo que ya contestó.
  invite_rejected_at?: null;
};

export async function traerFicha(alumnoId: string): Promise<FichaAlumno> {
  const { data, error } = await supabase
    .from('students')
    .select('id, full_name, email, user_id')
    .eq('id', alumnoId)
    .single();
  if (error) throw new Error(errorDeDatos(error));
  return data as FichaAlumno;
}

export async function editarFicha(alumnoId: string, datos: DatosFicha): Promise<void> {
  const { error } = await supabase.from('students').update(datos).eq('id', alumnoId);
  if (error) throw new Error(errorDeDatos(error));
}

// ---------------------------------------------------------------------------
// LO COBRADO
//
// Hasta acá, un pago confirmado desaparecía de la app: la pantalla de pagos
// solo muestra los que falta confirmar. O sea que el sistema sabía perfectamente
// cuánto entró y no había forma de preguntárselo. "¿Cuánto cobré en septiembre?"
// y "¿este me pagó?" son las dos preguntas que la app existe para responder.
//
// LA FECHA QUE VALE es cuándo entró la plata (`paid_on`), no cuándo el profesor
// dio el pago por bueno (`confirmed_at`). Si un alumno transfiere el 30 y el
// profe lo confirma el 2, esa plata es del mes que se fue. Cuando no hay
// `paid_on` —el alumno no lo completó— se usa la confirmación, que es lo más
// cercano que tenemos.
//
// El filtro contra la base va igual por `confirmed_at`, que es el campo que
// siempre existe: se traen todos y el mes efectivo se calcula acá.
// ---------------------------------------------------------------------------
export type Cobro = {
  id: string;
  student_id: string;
  alumno: string;
  foto: string | null;
  amount: number;
  fecha: string;                  // cuándo entró la plata, YYYY-MM-DD
  note: string | null;
  comprobante_borrado: boolean;   // se borró por antigüedad, no es que no lo mandó
  metodo: string;                 // 'cash' es efectivo
  loAnoteYo: boolean;             // lo anotó el profe, y no un aviso del alumno
};

// TODOS, Y DE A MIL.
//
// Traía trece meses. Alcanzaba con un filtro de mes, pero con uno de año el 2026
// mirado desde fines de 2027 salía por la mitad, y nada lo avisaba. Y Supabase
// corta cada respuesta en mil filas, también sin avisar: por eso se piden páginas
// hasta que una venga incompleta. El `id` desempata para que un pago no quede
// repetido o salteado entre dos páginas.
const POR_PAGINA = 1000;

async function pagosConfirmados(espacioId: string): Promise<Record<string, unknown>[]> {
  const todos: Record<string, unknown>[] = [];
  for (;;) {
    const { data, error } = await supabase
      .from('payments')
      .select('id, student_id, amount, method, paid_on, confirmed_at, note, receipt_deleted_at, recorded_by_teacher')
      .eq('tenant_id', espacioId)
      .eq('status', 'confirmed')
      .order('confirmed_at', { ascending: false })
      .order('id')
      .range(todos.length, todos.length + POR_PAGINA - 1);
    if (error) throw new Error(errorDeDatos(error));
    todos.push(...((data ?? []) as Record<string, unknown>[]));
    if ((data ?? []).length < POR_PAGINA) return todos;
  }
}

export async function traerCobros(espacioId: string): Promise<Cobro[]> {
  const [pagos, alumnos] = await Promise.all([
    pagosConfirmados(espacioId),
    traerAlumnosDeSiempre(espacioId),
  ]);

  const nombre = new Map(alumnos.map((a) => [a.id, a.full_name]));
  const foto = new Map(alumnos.map((a) => [a.id, a.avatar_url]));

  return pagos.map((r) => {
    return {
      id: String(r.id),
      student_id: String(r.student_id),
      alumno: nombre.get(String(r.student_id)) ?? 'Alumno',
      foto: foto.get(String(r.student_id)) ?? null,
      amount: num(r.amount),
      fecha: (r.paid_on as string) ?? diaLocal(String(r.confirmed_at)),
      note: (r.note as string) ?? null,
      comprobante_borrado: r.receipt_deleted_at != null,
      metodo: String(r.method),
      loAnoteYo: r.recorded_by_teacher === true,
    };
  });
}

// Aplica la plata a favor de los alumnos del espacio a los cargos que tengan
// pendientes (migración 0021). La tarea nocturna hace lo mismo; esto es para
// que no haya que esperar hasta las 3 de la mañana cuando el profe acaba de
// generar los cargos del mes.
export async function asegurarImputaciones(espacioId: string): Promise<number> {
  const { data, error } = await supabase.rpc('asegurar_imputaciones', {
    p_tenant_id: espacioId,
  });
  if (error) throw new Error(errorDeDatos(error));
  return Number(data ?? 0);
}

// ---------------------------------------------------------------------------
// LAS CLASES DE TODO EL ESPACIO, NO LAS DE UN GRUPO
//
// `traerClases` pide las de un grupo, que es lo que necesita el detalle. La
// pantalla de inicio necesita lo contrario: qué hay hoy, sin importar de qué
// grupo. Un profesor con cuatro grupos no quiere entrar a los cuatro para
// enterarse de que a las 20:00 tiene bachata.
// ---------------------------------------------------------------------------
// El grupo viene ENTERO y no con el id y el nombre. Antes venían solo esos dos
// y la pantalla de Hoy armaba un Grupo falso con un "as Grupo" para pasárselo a
// asistencia: todo lo demás —los precios, el formato, el horario— quedaba en
// undefined, y al volver de tomar asistencia la pantalla del grupo se caía
// entera al intentar mostrar un precio que no existía. Un objeto a medias
// disfrazado de objeto entero es una bomba con retardo; traerlo completo
// cuesta tres columnas más en la consulta.
export type ClaseDelEspacio = Clase & { grupo: Grupo | null };

export async function traerClasesDelEspacio(
  espacioId: string,
  desde: string,
  hasta: string,
): Promise<ClaseDelEspacio[]> {
  const { data, error } = await supabase
    .from('sessions')
    .select(
      'id, date, start_time, duration_min, title, recap, status, venue, address, ' +
      `grupo:groups(${COLUMNAS_GRUPO})`,
    )
    .eq('tenant_id', espacioId)
    .gte('date', desde)
    .lte('date', hasta)
    .order('date')
    .order('start_time', { nullsFirst: true });
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []) as unknown as ClaseDelEspacio[];
}

// Las clases de hoy de varios espacios a la vez, para que "Tus espacios" diga en
// cuál hay que dar clase. Una sola consulta y no una por espacio.
export type ClaseDeHoy = {
  tenant_id: string;
  start_time: string | null;
  duration_min: number | null;
  grupo: { name: string } | null;
};

export async function traerClasesDeHoy(espacios: string[], hoy: string): Promise<ClaseDeHoy[]> {
  if (espacios.length === 0) return [];
  const { data, error } = await supabase
    .from('sessions')
    .select('tenant_id, start_time, duration_min, grupo:groups(name)')
    .in('tenant_id', espacios)
    .eq('date', hoy)
    .eq('status', 'scheduled')
    .order('start_time', { nullsFirst: true });
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []) as unknown as ClaseDeHoy[];
}

// ---------------------------------------------------------------------------
// RENOMBRAR EL ESPACIO
//
// El nombre del espacio no es decorativo: es lo que el alumno ve arriba de
// todo al abrir su app, y lo que dice de quién son las clases que está
// mirando. Hasta ahora se escribía una vez al crear la cuenta y no había
// forma de corregirlo ni de un error de tipeo.
//
// La regla que permite esto ya existía desde la 0002 y es solo para el DUEÑO
// del espacio, no para cualquier miembro del equipo: un profesor invitado
// puede dar clases, no renombrar la escuela de otro.
// ---------------------------------------------------------------------------
export async function editarEspacio(
  espacioId: string,
  datos: { name?: string; avatar_url?: string | null },
): Promise<Espacio> {
  const { data, error } = await supabase
    .from('tenants')
    .update(datos)
    .eq('id', espacioId)
    .select('id, name, avatar_url, plan, disciplinas:tenant_disciplines(slug, nota)')
    .single();
  // La regla es del dueño: al que no lo es no le da error, le contesta que no cambió nada.
  if (error?.code === 'PGRST116') {
    throw new Error('Sólo quien creó la escuela puede cambiar el nombre y el logo.');
  }
  if (error) throw new Error(errorDeDatos(error));
  return normalizarEspacio(data);
}

// ---------------------------------------------------------------------------
// LO QUE ENSEÑA LA ESCUELA  (migración 0037)
//
// El catálogo lo lee cualquiera que entró a la app: es la lista del menú.
// Nadie lo escribe desde acá — se cambia con una migración— así que no hay
// función para eso.
// ---------------------------------------------------------------------------
export async function traerDisciplinas(): Promise<Catalogo> {
  // Dos consultas y no un join. Son dos tablas chicas y fijas, y pedirlas por
  // separado evita que el nombre del grupo viaje repetido en cada una de las
  // cien actividades. Van juntas, así la pantalla espera una sola vez.
  const [g, d] = await Promise.all([
    supabase.from('discipline_groups').select('slug, name, orden').order('orden').order('name'),
    supabase.from('disciplines').select('slug, name, orden, grupo').order('orden').order('name'),
  ]);
  if (g.error) throw new Error(errorDeDatos(g.error));
  if (d.error) throw new Error(errorDeDatos(d.error));
  return {
    grupos: (g.data ?? []) as GrupoDeDisciplinas[],
    disciplinas: (d.data ?? []) as Disciplina[],
  };
}

// Se guarda la lista entera: borrar lo que ya no está y agregar lo nuevo.
//
// Es el mismo patrón que `guardarHorarios`, y por el mismo motivo: comparar
// qué cambió del lado de la app y mandar solo la diferencia es más código y
// un error más —el que deja una fila que ya nadie quería— a cambio de ahorrar
// dos consultas sobre una tabla de cinco filas.
export async function guardarDisciplinas(
  espacioId: string,
  actividades: ActividadDelEspacio[],
): Promise<void> {
  const { error: borrado } = await supabase
    .from('tenant_disciplines')
    .delete()
    .eq('tenant_id', espacioId);
  if (borrado) throw new Error(errorDeDatos(borrado));

  if (actividades.length === 0) return;

  const { error } = await supabase
    .from('tenant_disciplines')
    .insert(actividades.map((a) => ({
      tenant_id: espacioId,
      slug: a.slug,
      // La base rechaza una nota vacía con espacios: o hay algo o es nula.
      nota: a.nota?.trim() || null,
    })));
  if (error) throw new Error(errorDeDatos(error));
}

// Supabase devuelve la relación como [{slug}]. Acá se aplana a string[], para
// que ninguna pantalla tenga que saber cómo viene armada la consulta.
export function normalizarEspacio(fila: unknown): Espacio {
  const r = (fila ?? {}) as Record<string, unknown>;
  const ds = (r.disciplinas ?? []) as { slug: unknown; nota: unknown }[];
  return {
    id: String(r.id),
    name: String(r.name),
    avatar_url: (r.avatar_url as string) ?? null,
    plan: String(r.plan ?? 'free'),
    disciplinas: ds.map((d) => ({
      slug: String(d.slug),
      nota: (d.nota as string) ?? null,
    })),
  };
}

// ---------------------------------------------------------------------------
// EL LOGO DE LA ESCUELA  (migración 0026)
//
// El depósito es PÚBLICO, al revés que el de comprobantes: un logo existe para
// que lo vean, y firmarle un enlace temporal a una imagen que va a estar en
// todas las pantallas sería trabajo inútil. Lo que está cerrado es quién
// escribe: solo el dueño, y solo en la carpeta de su espacio.
//
// Cada archivo lleva un nombre nuevo en vez de pisar el anterior. Reemplazar
// una imagen por otra con el mismo nombre deja a los navegadores mostrando la
// vieja durante horas; un nombre nuevo se ve al instante.
// ---------------------------------------------------------------------------
export const LOGO_MAX_MB = 2;

export async function subirLogo(espacioId: string, archivo: Blob): Promise<string> {
  // Siempre .jpg: lo que llega acá ya pasó por el recortador, que devuelve un
  // cuadrado de 512 en JPEG.
  const ruta = `${espacioId}/${idUnico()}.jpg`;
  const { error } = await supabase.storage
    .from('logos')
    .upload(ruta, archivo, { contentType: 'image/jpeg' });
  if (error) throw new Error(errorDeDatos(error));
  const { data } = supabase.storage.from('logos').getPublicUrl(ruta);
  return data.publicUrl;
}


// ---------------------------------------------------------------------------
// DÓNDE LE TRANSFIEREN AL PROFE  (migración 0024)
//
// Lo cargan acá y lo leen los alumnos de ese espacio. El alumno nunca escribe
// sobre esta tabla: eso lo garantiza la política de RLS, no estas funciones.
//
// Archivar en vez de borrar: un medio de pago viejo explica transferencias
// viejas. Borrarlo dejaría pagos declarados apuntando a una cuenta que la app
// ya no sabe cuál era.
// ---------------------------------------------------------------------------
export type MedioDePago = {
  id: string;
  kind: 'transfer';
  holder: string;
  alias: string | null;
  cbu: string | null;
  bank: string | null;
  note: string | null;
  status: 'active' | 'archived';
};

export type DatosMedioDePago = {
  holder: string;
  alias: string | null;
  cbu: string | null;
  bank: string | null;
  note: string | null;
};

const COLUMNAS_MEDIO = 'id, kind, holder, alias, cbu, bank, note, status';

export async function traerMediosDePago(espacioId: string): Promise<MedioDePago[]> {
  const { data, error } = await supabase
    .from('payment_methods')
    .select(COLUMNAS_MEDIO)
    .eq('tenant_id', espacioId)
    .eq('status', 'active')
    .order('created_at');
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []) as MedioDePago[];
}

export async function crearMedioDePago(
  espacioId: string,
  datos: DatosMedioDePago,
): Promise<void> {
  const { error } = await supabase
    .from('payment_methods')
    .insert({ tenant_id: espacioId, kind: 'transfer', ...datos });
  if (error) throw new Error(errorDeDatos(error));
}

export async function editarMedioDePago(id: string, datos: DatosMedioDePago): Promise<void> {
  const { error } = await supabase.from('payment_methods').update(datos).eq('id', id);
  if (error) throw new Error(errorDeDatos(error));
}

export async function archivarMedioDePago(id: string): Promise<void> {
  const { error } = await supabase
    .from('payment_methods')
    .update({ status: 'archived' })
    .eq('id', id);
  if (error) throw new Error(errorDeDatos(error));
}


// ---------------------------------------------------------------------------
// EL PERÍODO DE UNA FORMACIÓN
//
// Una formación es un programa con principio y fin —dos meses, ocho clases— y
// eso es lo que la define. Hasta ahora las fechas estaban en el formulario
// como dos campos opcionales al final, debajo del cupo, y no se mostraban en
// ninguna pantalla salvo mezcladas en una línea de datos sueltos.
//
// Devuelve null para los grupos regulares: esos no terminan, y decir "sin
// fecha de fin" sería ruido.
// ---------------------------------------------------------------------------
export function periodoDe(
  g: { format: Formato; start_date: string | null; end_date: string | null },
  hoy: string,
  // La lista lo dice corto; adentro del grupo, con el mes entero.
  decir: (iso: string, hoy: string) => string = diaYMes,
): string | null {
  if (g.format !== 'cycle') return null;
  if (!g.end_date) return 'sin fecha de fin';
  // La de un solo día. "del 16/01/2027 al 16/01/2027" era la misma fecha dos veces.
  if (esDeUnSoloDia(g)) {
    // La fecha ya está en la hojita; acá va lo que la hojita no dice.
    if (g.end_date === hoy) return 'es hoy';
    return g.end_date < hoy ? `fue el ${decir(g.end_date, hoy)}` : 'un solo día';
  }
  if (g.end_date < hoy) return `terminó el ${decir(g.end_date, hoy)}`;
  if (g.start_date && g.start_date > hoy) {
    // El año una sola vez: "del 4 feb al 25 mar 2027".
    const mismoAnio = g.start_date.slice(0, 4) === g.end_date.slice(0, 4);
    return `del ${decir(g.start_date, mismoAnio ? g.start_date : hoy)} al ${decir(g.end_date, hoy)}`;
  }
  return `termina el ${decir(g.end_date, hoy)}`;
}


// ===========================================================================
// EL RESUMEN DEL ESPACIO
//
// Sale de las dos vistas de la 0045. Lo que NO sale de acá es lo cobrado: eso
// lo sigue trayendo `traerCobros`, que es su única fuente en toda la app. Dos
// lugares calculando el mismo total con criterios apenas distintos es la forma
// más rápida de que el profesor deje de creerle a los dos.
// ===========================================================================

export type ResumenDelMes = {
  mes: string;                 // 'YYYY-MM'
  clasesDictadas: number;
  clasesCanceladas: number;
  presentes: number;
  ausentes: number;
  justificados: number;
  altas: number;
  bajas: number;
  activos: number;
  vencio: number;
  // Cuánto de lo que venció en ese mes está pagado hoy, sin importar cuándo se
  // pagó. La vista lo llama `entro`, que se confunde con la plata que entró en
  // el mes — que es otra cosa y vive en `traerCobros`.
  cubierto: number;
};

export async function traerResumen(espacioId: string): Promise<ResumenDelMes[]> {
  const { data, error } = await supabase
    .from('tenant_month_summary')
    .select('mes, clases_dictadas, clases_canceladas, presentes, ausentes, justificados,'
            + ' altas, bajas, activos_al_cierre, vencio, entro')
    .eq('tenant_id', espacioId)
    .order('mes', { ascending: false });
  if (error) throw new Error(errorDeDatos(error));

  // Las vistas de la 0045 no están en los tipos generados de Supabase, así que
  // el cliente no sabe qué devuelven y las tipa como error. Se cruza acá, una
  // sola vez y a la vista, en lugar de salpicar la función de `any`.
  const filas = (data ?? []) as unknown as Record<string, unknown>[];
  return filas.map((r) => {
    return {
      mes: String(r.mes),
      clasesDictadas: num(r.clases_dictadas),
      clasesCanceladas: num(r.clases_canceladas),
      presentes: num(r.presentes),
      ausentes: num(r.ausentes),
      justificados: num(r.justificados),
      altas: num(r.altas),
      bajas: num(r.bajas),
      activos: num(r.activos_al_cierre),
      vencio: num(r.vencio),
      cubierto: num(r.entro),
    };
  });
}

export type PresentismoDeGrupo = {
  mes: string;
  grupoId: string;
  presentes: number;
  computadas: number;
};

export async function traerPresentismoPorGrupo(
  espacioId: string,
): Promise<PresentismoDeGrupo[]> {
  const { data, error } = await supabase
    .from('tenant_group_attendance')
    .select('mes, group_id, presentes, computadas')
    .eq('tenant_id', espacioId);
  if (error) throw new Error(errorDeDatos(error));

  const filas = (data ?? []) as unknown as Record<string, unknown>[];
  return filas.map((r) => {
    return {
      mes: String(r.mes),
      grupoId: String(r.group_id),
      presentes: num(r.presentes),
      computadas: num(r.computadas),
    };
  });
}
