// ============================================================================
// Lo que la app del alumno le pide a la base.
//
// SOBRE LA SEGURIDAD: igual que del lado del profesor, ninguna consulta filtra
// por alumno. No hace falta y no serviría: quien decide qué ve cada uno son
// las políticas de la migración 0005, del lado de Postgres. Los .eq() que
// aparecen son para elegir DE QUÉ ESCUELA está mirando, cuando cursa con más
// de un profesor.
// ============================================================================
import { supabase } from '../lib/supabase';
import { errorDeDatos, SESION_VENCIDA } from '../comun/errores';
import { errorDeCuenta } from '../comun/erroresDeCuenta';
import { agendaDelDia, hoyISO } from '../comun/fechas';
import { idUnico } from '../comun/id';

export type MiFicha = {
  id: string;
  full_name: string;
  avatar_url: string | null;
  tenant_id: string;
  // Desde cuándo está en pausa (migración 0056). Vacío, no lo está.
  paused_at: string | null;
  escuela: {
    name: string;
    avatar_url: string | null;
    // Qué enseña (migración 0037). Vienen con el nombre para mostrar listo:
    // la app del alumno no tiene por qué conocer el catálogo.
    disciplinas: {
      nota: string | null;
      disciplina: { name: string; orden: number } | null;
    }[];
  } | null;
};

export type MiClase = {
  id: string;
  group_id: string;
  date: string;
  start_time: string | null;
  duration_min: number | null;
  title: string | null;
  recap: string | null;
  status: 'scheduled' | 'cancelled';
  venue: string | null;
  address: string | null;
  grupo: {
    name: string;
    venue: string | null;
    address: string | null;
    // Migración 0032. Si es online no hay mapa: hay un enlace.
    online: boolean;
    meeting_url: string | null;
    // De qué es (migración 0039). Con el nombre ya traducido: la app del
    // alumno no conoce el catálogo ni tiene por qué.
    disciplina: { name: string } | null;
  } | null;
};

export type MiCargo = {
  id: string;
  concept: string;
  amount: number;
  due_date: string | null;
  period: string | null;
  // La clase que se cobra. Vacío en una cuota o un pago único.
  session_id: string | null;
  // Cuánto de este cargo ya está cubierto por pagos confirmados. Sale de las
  // imputaciones, que es lo mismo que mira el saldo: sin esto un cargo pagado
  // y uno que vence mañana se ven idénticos.
  pagado: number;
};

export type MiPago = {
  id: string;
  amount: number;
  status: 'declared' | 'confirmed' | 'rejected';
  declared_at: string;
  paid_on: string | null;
  confirmed_at: string | null;
  note: string | null;
  metodo: string;                // 'cash' es efectivo
  loAnotoSuProfe: boolean;       // no lo avisó él: lo anotó el profe (migración 0052)
};

const num = (v: unknown): number => Number(v ?? 0);

// ---------------------------------------------------------------------------
// INVITACIONES
//
// Quedar anotado en el curso de alguien no es un trámite: es aceptar que esa
// persona te cobre. Por eso no pasa solo. La app muestra quién te anotó, con
// qué nombre y a qué grupo, y espera una respuesta.
// ---------------------------------------------------------------------------
export type Modo = 'per_session' | 'per_period' | 'one_time';

// Los precios de un grupo, para elegir cómo pagarlo (migración 0050). `modo` es la
// forma que corre hoy, mientras no elija.
export type FormaDePago = {
  grupo_id: string;
  grupo: string;
  modo: Modo;
  desde: string | null;
  por_clase: number | null;
  por_mes: number | null;
  todo_junto: number | null;
  cuota_desde: string;         // si elige la cuota, desde qué día vale
};

export type Invitacion = {
  student_id: string;
  escuela: string;
  disciplina: string | null;
  anotado_como: string | null;   // vacío si el profe puso sólo el correo
  grupos: string;
  formas_de_pago: FormaDePago[];
};

export async function invitacionesPendientes(): Promise<Invitacion[]> {
  const { data, error } = await supabase.rpc('invitaciones_pendientes');
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []) as Invitacion[];
}

// El nombre y la forma de pago van en la misma llamada que el sí: o queda todo, o no
// queda nada. Cortado en el medio, entraría sin nombre o sin haber elegido.
export async function aceptarInvitacion(
  studentId: string,
  nombre: string,
  formas: { grupo_id: string; modo: Modo }[],
  yo?: MiFicha,
): Promise<void> {
  const { error } = await supabase.rpc('aceptar_invitacion', {
    p_student_id: studentId,
    p_nombre: nombre,
    p_formas: formas,
  });
  if (error) throw new Error(errorDeDatos(error));

  // Si ya cursaba en otra escuela, la ficha nueva se pone al día con su foto. Sin
  // esto el profe nuevo lo veía sin cara, aunque la persona ya hubiera puesto una.
  //
  // Si falla no se le dice nada: la invitación quedó aceptada, que es lo que vino
  // a hacer, y el perfil se empareja la próxima vez que lo guarde.
  if (yo) {
    try {
      await guardarMiPerfil(yo.full_name, yo.avatar_url);
    } catch (e) {
      console.error('No se pudo emparejar el perfil en la escuela nueva:', e);
    }
  }
}

// Los grupos de esta escuela donde todavía no eligió. Es para el que ya estaba: al
// nuevo se le pregunta en la invitación.
export async function misFormasPorElegir(ficha: MiFicha): Promise<FormaDePago[]> {
  const { data, error } = await supabase.rpc('mis_formas_por_elegir');
  if (error) throw new Error(errorDeDatos(error));
  return ((data ?? []) as (FormaDePago & { student_id: string })[])
    .filter((f) => f.student_id === ficha.id);
}

export async function elegirFormaDePago(grupoId: string, modo: Modo): Promise<void> {
  const { error } = await supabase.rpc('elegir_forma_de_pago', {
    p_grupo_id: grupoId,
    p_modo: modo,
  });
  if (error) throw new Error(errorDeDatos(error));
}

export async function rechazarInvitacion(studentId: string): Promise<void> {
  const { error } = await supabase.rpc('rechazar_invitacion', { p_student_id: studentId });
  if (error) throw new Error(errorDeDatos(error));
}

// ---------------------------------------------------------------------------
// LO MIO NO ES LO QUE PUEDO VER
//
// Todas las consultas de esta app filtran por ESCUELA Y POR FICHA. Pedir solo
// por escuela y dejar que RLS recorte el resto parece alcanzar —y alcanza,
// mientras quien mira sea nada más que alumno— pero se rompe con la persona
// para la que esta app existe: el profesor que además toma clases.
//
// RLS le deja ver todo lo de SU escuela, porque lo necesita para Cobros. Si
// esta app pide "los cargos de la escuela X" y suma lo que vuelve, a ese
// profesor le muestra la deuda de sus seis alumnos como si fuera propia. No es
// una fuga —tiene derecho a ver esos datos— es que la pantalla del alumno los
// lee como suyos.
//
// RLS contesta "qué tenés permitido ver". Acá hay que preguntar otra cosa:
// "qué es tuyo". Son dos preguntas distintas y la segunda se hace explícita,
// con el id de la ficha.
// ---------------------------------------------------------------------------
export async function misFichas(): Promise<MiFicha[]> {
  // Las fichas de ESTA persona. Sin esto, un profesor ve una tarjeta por cada
  // alumno de su escuela, todas de la misma escuela.
  const { data: usuario } = await supabase.auth.getUser();
  const uid = usuario.user?.id;
  if (!uid) return [];

  const { data, error } = await supabase
    .from('students')
    .select(
      'id, full_name, avatar_url, tenant_id, paused_at, ' +
      'escuela:tenants(name, avatar_url, ' +
      'disciplinas:tenant_disciplines(nota, disciplina:disciplines(name, orden)))',
    )
    .eq('user_id', uid)
    // La más vieja primero. Sin orden, la base las devuelve como quiere y la
    // pantalla podía cambiar sola entre una entrada y la otra.
    .order('created_at');
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []) as unknown as MiFicha[];
}

// QUIÉN SOS, CUANDO TENÉS VARIAS FICHAS.
//
// Cada profe anota al alumno con el nombre que le parece y sin foto, así que
// hasta que la persona guarda su perfil las fichas pueden no coincidir. Se elige
// una que ya tenga foto, porque esa la tocó ella; si ninguna tiene, la más vieja.
export function laFichaQueMeRepresenta(fichas: MiFicha[]): MiFicha {
  return fichas.find((f) => f.avatar_url) ?? fichas[0];
}

// "Bachata · Salsa", en el orden del catálogo. Vacío si la escuela todavía
// no cargó ninguna: ahí la pantalla no muestra la línea en vez de mostrarla
// en blanco.
export function queEnsena(ficha: MiFicha): string | null {
  const ds = (ficha.escuela?.disciplinas ?? [])
    .filter((x) => x.disciplina !== null)
    .sort((a, b) =>
      a.disciplina!.orden - b.disciplina!.orden
      || a.disciplina!.name.localeCompare(b.disciplina!.name))
    // "Bachata Influence": la actividad y, si el profe la aclaró, su estilo.
    // Se leen como una sola cosa porque para el alumno lo son.
    .map((x) => x.disciplina!.name + (x.nota ? ` ${x.nota}` : ''));
  return ds.length > 0 ? ds.join(' · ') : null;
}

// Los grupos donde esta ficha esta o estuvo anotada. Sin filtrar por estado:
// alguien que dejo un grupo igual quiere poder repasar lo que vio ahi.
async function misGrupos(ficha: MiFicha): Promise<string[]> {
  const { data, error } = await supabase
    .from('enrollments')
    .select('group_id')
    .eq('student_id', ficha.id);
  if (error) throw new Error(errorDeDatos(error));
  const ids = (data ?? []).map((r) => String((r as Record<string, unknown>).group_id));
  return Array.from(new Set(ids));
}

export async function misClases(ficha: MiFicha): Promise<MiClase[]> {
  // Las clases del alumno son las de SUS grupos, no las de la escuela.
  const grupos = await misGrupos(ficha);
  if (grupos.length === 0) return [];

  const { data, error } = await supabase
    .from('sessions')
    .select(
      'id, group_id, date, start_time, duration_min, title, recap, status, venue, address, ' +
      'grupo:groups(name, venue, address, online, meeting_url, ' +
      'disciplina:disciplines(name))',
    )
    .eq('tenant_id', ficha.tenant_id)
    .in('group_id', grupos)
    .order('date', { ascending: false })
    // Al revés también la hora: la pantalla da vuelta las que vienen, y sin esto
    // dos clases del mismo día salían en cualquier orden.
    .order('start_time', { ascending: false, nullsFirst: false });
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []) as unknown as MiClase[];
}

export async function misCargos(ficha: MiFicha): Promise<MiCargo[]> {
  const { data, error } = await supabase
    .from('charges')
    .select('id, concept, amount, due_date, period, session_id, imputaciones:payment_allocations(amount)')
    .eq('tenant_id', ficha.tenant_id)
    .eq('student_id', ficha.id)
    .eq('status', 'active')
    .order('due_date', { nullsFirst: false });
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []).map((c) => {
    const r = c as Record<string, unknown>;
    const imputaciones = (r.imputaciones ?? []) as { amount: unknown }[];
    return {
      id: String(r.id),
      concept: String(r.concept),
      amount: num(r.amount),
      due_date: (r.due_date as string) ?? null,
      period: (r.period as string) ?? null,
      session_id: (r.session_id as string) ?? null,
      pagado: imputaciones.reduce((s, i) => s + num(i.amount), 0),
    };
  });
}

// Las cuotas que pagó enteras, con lo que salía la clase suelta en ese momento
// (migración 0048). Aparte de misCargos para que no dependan una de otra: esto es
// un extra de Progreso, y aquello es la cuenta.
export type MiCuotaPagada = {
  mes: string;                 // 'YYYY-MM'
  monto: number;
  porClase: number;
  grupoId: string;
  desde: string | null;        // desde y hasta cuándo estuvo anotado
  hasta: string | null;
};

export async function misCuotasPagadas(ficha: MiFicha): Promise<MiCuotaPagada[]> {
  const { data, error } = await supabase
    .from('charges')
    .select(
      'amount, period, session_price, imputaciones:payment_allocations(amount), ' +
      'inscripcion:enrollments(group_id, start_date, end_date)',
    )
    .eq('tenant_id', ficha.tenant_id)
    .eq('student_id', ficha.id)
    .eq('status', 'active')
    .not('session_price', 'is', null)
    // Hasta el 22/12/2026 un cobro aparte —unos materiales— llevaba mes, y la base
    // le anotaba precio como si fuera una cuota. La app las nombra siempre así.
    .like('concept', 'Cuota %');
  if (error) throw new Error(errorDeDatos(error));
  return ((data ?? []) as unknown as Record<string, unknown>[]).flatMap((r) => {
    const imputaciones = (r.imputaciones ?? []) as { amount: unknown }[];
    const pagado = imputaciones.reduce((s, i) => s + num(i.amount), 0);
    const ins = r.inscripcion as { group_id: string; start_date: string | null; end_date: string | null } | null;
    if (!ins || !r.period || pagado < num(r.amount)) return [];
    return [{
      mes: String(r.period),
      monto: num(r.amount),
      porClase: num(r.session_price),
      grupoId: ins.group_id,
      desde: ins.start_date,
      hasta: ins.end_date,
    }];
  });
}

// Dos números, no uno: lo que debe y lo que tiene a favor. Nunca los dos a la
// vez —la imputación automática de la 0021 aplica el crédito a lo que se deba—
// pero decirle "al día" a alguien que pagó dos meses por adelantado es perder
// la mitad de la información que le importa.
// `debe` es lo VENCIDO y nada más; lo que todavía no venció viene aparte
// (migración 0031). Antes eran la misma cifra, y el alumno abría la app y
// leía como deuda el precio de clases que no habían pasado.
export type MiSaldo = { debe: number; aFavor: number; porVencer: number };

export async function miSaldo(ficha: MiFicha): Promise<MiSaldo> {
  const { data, error } = await supabase
    .from('student_account')
    .select('saldo, a_favor, por_vencer')
    .eq('tenant_id', ficha.tenant_id)
    .eq('student_id', ficha.id);
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []).reduce(
    (acc, f) => {
      const r = f as Record<string, unknown>;
      return {
        debe: acc.debe + num(r.saldo),
        aFavor: acc.aFavor + num(r.a_favor),
        porVencer: acc.porVencer + num(r.por_vencer),
      };
    },
    { debe: 0, aFavor: 0, porVencer: 0 },
  );
}

export async function misPagos(ficha: MiFicha): Promise<MiPago[]> {
  const { data, error } = await supabase
    .from('payments')
    .select('id, amount, method, status, declared_at, paid_on, confirmed_at, note, recorded_by_teacher')
    .eq('tenant_id', ficha.tenant_id)
    .eq('student_id', ficha.id)
    .order('declared_at', { ascending: false });
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []).map((p) => {
    const r = p as Record<string, unknown>;
    return {
      id: String(r.id),
      amount: num(r.amount),
      status: r.status as MiPago['status'],
      declared_at: String(r.declared_at),
      paid_on: (r.paid_on as string) ?? null,
      confirmed_at: (r.confirmed_at as string) ?? null,
      note: (r.note as string) ?? null,
      metodo: String(r.method),
      loAnotoSuProfe: r.recorded_by_teacher === true,
    };
  });
}

// Avisar que se transfirió.
//
// El alumno solo puede crear el pago como "declarado": la política de la 0005
// le impide marcarlo confirmado, y eso está probado. Confirmar es del profe,
// y es lo único de todo el circuito que no se automatiza — porque es la
// decisión de dar por buena la plata.
export async function declararPago(datos: {
  tenant_id: string;
  student_id: string;
  amount: number;
  paid_on: string | null;
  note: string | null;
  receipt_url: string | null;
}): Promise<void> {
  const { error } = await supabase
    .from('payments')
    .insert({ ...datos, status: 'declared', method: 'transfer' });
  if (error) throw new Error(errorDeDatos(error));
}

// ---------------------------------------------------------------------------
// COMPROBANTES
//
// El archivo va a un depósito privado, ordenado como
// comprobantes/<tenant_id>/<student_id>/<archivo>. Esa forma es la que hacen
// cumplir las reglas de la 0014: la primera carpeta habilita al profesor, la
// segunda al alumno.
//
// En payments.receipt_url se guarda la RUTA, no una dirección web. Una
// dirección de un depósito privado no sirve pegada en ningún lado: para abrir
// el archivo hay que pedir un enlace temporal, y para eso hay que tener
// permiso. La ruta es lo único que tiene sentido guardar.
// ---------------------------------------------------------------------------
export const COMPROBANTE_MAX_MB = 10;

export async function subirComprobante(
  archivo: File,
  tenantId: string,
  studentId: string,
): Promise<string> {
  const extension = (archivo.name.split('.').pop() ?? 'jpg').toLowerCase().slice(0, 5);
  const ruta = `${tenantId}/${studentId}/${idUnico()}.${extension}`;
  const { error } = await supabase.storage
    .from('comprobantes')
    .upload(ruta, archivo, { contentType: archivo.type || undefined });
  if (error) throw new Error(errorDeDatos(error));
  return ruta;
}

// ---------------------------------------------------------------------------
// CÓMO PAGO
//
// El alumno elige entre las dos formas que el profesor puso precio: por clase
// o por mes. La elección es suya y no necesita aprobación — el profesor ya
// jugó su carta al fijar el descuento de la cuota.
//
// El cambio vale desde el 1 del mes siguiente. El mes en curso ya se cobró o
// ya se cursó.
// ---------------------------------------------------------------------------
export type MiArreglo = {
  id: string;
  billing_mode: 'per_session' | 'per_period' | 'one_time';
  start_date: string | null;
  end_date: string | null;
  grupo: {
    id: string;
    name: string;
    status: string;
    end_date: string | null;
    disciplina: { name: string } | null;
    price_per_session: number | null;
    price_per_period: number | null;
    price_one_time: number | null;
    // Solo para contarlos: cuántas veces por semana se junta el grupo. Es lo
    // que hace que la comparación entre venir suelto y pagar la cuota dé
    // bien en un grupo de martes y jueves.
    horarios: { id: string; por_mes: number | null }[];
  } | null;
};

export async function misArreglos(ficha: MiFicha): Promise<MiArreglo[]> {
  const { data, error } = await supabase
    .from('enrollments')
    .select(
      'id, billing_mode, start_date, end_date, ' +
      'grupo:groups(id, name, status, end_date, disciplina:disciplines(name), ' +
      'price_per_session, price_per_period, price_one_time, ' +
      'horarios:group_schedule(id, por_mes))',
    )
    .eq('tenant_id', ficha.tenant_id)
    .eq('student_id', ficha.id)
    .eq('status', 'active')
    .order('start_date');
  if (error) throw new Error(errorDeDatos(error));
  // Los de un grupo que ya no se da siguen activos, para que conserve sus clases. Pero no
  // hay nada que elegir ni que ahorrar en algo que no se cobra más.
  const hoy = hoyISO();
  return ((data ?? []) as unknown as MiArreglo[]).filter(
    (a) => !a.grupo || (a.grupo.status === 'active' && (!a.grupo.end_date || a.grupo.end_date >= hoy)),
  );
}

// Devuelve desde cuándo vale el cambio.
export async function cambiarFormaDePago(
  grupoId: string,
  modo: 'per_session' | 'per_period',
): Promise<string> {
  const { data, error } = await supabase.rpc('cambiar_forma_de_pago', {
    p_grupo_id: grupoId,
    p_modo: modo,
  });
  if (error) throw new Error(errorDeDatos(error));
  return String(data);
}

// ---------------------------------------------------------------------------
// MI PERFIL
//
// El nombre y la foto son de la persona, no del profesor que la anotó. Hasta
// la 0023 la ficha era del profesor: él la creaba y la editaba para siempre, y
// el alumno veía el nombre que a él se le hubiera ocurrido escribir.
//
// Va por función y no por un update directo porque RLS protege filas y no
// columnas: dejar al alumno escribir su fila entera le permitiría cambiarse de
// escuela o pisarse el correo. La función toca exactamente dos columnas.
// ---------------------------------------------------------------------------
export async function guardarMiPerfil(
  nombre: string,
  avatarUrl?: string | null,
): Promise<number> {
  // Cadena vacía quiere decir "sacala"; nulo querría decir "no la toques", y
  // con eso el botón de sacar la foto no hacía nada (migración 0029).
  const { data, error } = await supabase.rpc('actualizar_mi_ficha', {
    p_nombre: nombre,
    p_avatar_url: avatarUrl ?? '',
  });
  if (error) throw new Error(errorDeDatos(error));
  return Number(data ?? 0);
}

// Y el nombre, para no hacérselo escribir. Se le muestra antes de guardarlo.
export function nombreDeGoogle(usuario: { user_metadata?: Record<string, unknown> }): string {
  const m = usuario.user_metadata ?? {};
  const nombre = m.full_name ?? m.name;
  return typeof nombre === 'string' ? nombre : '';
}

// La foto que Google ya tiene de la persona. Si entró con Google, no hay
// ninguna razón para pedirle que suba una.
export function fotoDeGoogle(usuario: { user_metadata?: Record<string, unknown> }): string | null {
  const m = usuario.user_metadata ?? {};
  const url = (m.avatar_url ?? m.picture) as string | undefined;
  return url && url.startsWith('https://') ? url : null;
}


// ---------------------------------------------------------------------------
// DÓNDE LE TRANSFIERO A MI PROFE  (migración 0024)
//
// Solo lectura, y la política de RLS solo deja ver los medios activos de las
// escuelas donde esta persona tiene ficha. Si algún día esta consulta se
// escribiera mal, lo peor que puede devolver es nada: no hay forma de que
// traiga el CBU de otro profesor.
// ---------------------------------------------------------------------------
export type DondeTransferir = {
  id: string;
  holder: string;
  alias: string | null;
  cbu: string | null;
  bank: string | null;
  note: string | null;
};

export async function misMediosDePago(tenantId: string): Promise<DondeTransferir[]> {
  const { data, error } = await supabase
    .from('payment_methods')
    .select('id, holder, alias, cbu, bank, note')
    .eq('tenant_id', tenantId)
    .order('created_at');
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []) as DondeTransferir[];
}


// ---------------------------------------------------------------------------
// EL RESUMEN DE CADA ESCUELA
//
// Para la pantalla de quien cursa con más de un profesor. Antes esa pantalla
// era una lista de nombres: había que entrar a cada escuela para enterarse de
// si tenías clase hoy o de si debías plata, y la app te hacía elegir sin
// decirte nada con qué elegir.
//
// Son dos consultas chicas por escuela, en paralelo. Alguien con cinco
// profesores es un caso raro; alguien con dos es lo normal.
// ---------------------------------------------------------------------------
export type ResumenEscuela = {
  ficha: MiFicha;
  proxima: MiClase | null;
  debe: number;
  aFavor: number;
};

async function miProximaClase(ficha: MiFicha): Promise<MiClase | null> {
  const grupos = await misGrupos(ficha);
  if (grupos.length === 0) return null;

  const { data, error } = await supabase
    .from('sessions')
    .select('id, group_id, date, start_time, duration_min, title, recap, status, venue, address, grupo:groups(name, venue, address, online, meeting_url)')
    .eq('tenant_id', ficha.tenant_id)
    .in('group_id', grupos)
    .eq('status', 'scheduled')
    // El día de acá y no el de Londres: con toISOString, después de las nueve de
    // la noche en Buenos Aires ya era mañana.
    .gte('date', hoyISO())
    .order('date')
    .order('start_time', { nullsFirst: true })
    // Varias y no una: las de hoy que ya terminaron se saltean acá abajo.
    .limit(10);
  if (error) throw new Error(errorDeDatos(error));
  const filas = (data ?? []) as unknown as MiClase[];
  const deHoy = agendaDelDia(filas.filter((c) => c.date === hoyISO()));
  return deHoy.find((x) => x.estado !== 'termino')?.clase
    ?? filas.find((c) => c.date > hoyISO())
    ?? deHoy[0]?.clase
    ?? null;
}

export async function resumenDeMisEscuelas(fichas: MiFicha[]): Promise<ResumenEscuela[]> {
  return Promise.all(
    fichas.map(async (ficha) => {
      const [proxima, saldo] = await Promise.all([
        miProximaClase(ficha),
        miSaldo(ficha),
      ]);
      return { ficha, proxima, debe: saldo.debe, aFavor: saldo.aFavor };
    }),
  );
}


// ---------------------------------------------------------------------------
// ¿ESTA PERSONA TAMBIÉN DA CLASES?
//
// Es más común de lo que parece: casi todos los profesores siguen tomando
// clases con otros. Sin esto, esa persona termina creándose un segundo usuario
// con otro correo, y a partir de ahí tiene dos vidas que no se hablan.
//
// La pregunta se contesta sola con RLS: la política de tenant_members solo
// deja ver las membresías de los espacios propios, así que si devuelve algo,
// esta persona es profesora en alguno.
//
// No tira error a propósito: esto decide si se muestra un botón, no si la app
// funciona. Si falla, no se muestra y listo.
// ---------------------------------------------------------------------------
export async function tambienDoyClases(): Promise<boolean> {
  const { count, error } = await supabase
    .from('tenant_members')
    .select('tenant_id', { count: 'exact', head: true });
  if (error) return false;
  return (count ?? 0) > 0;
}


// ---------------------------------------------------------------------------
// MI FOTO  (migración 0027)
//
// La carpeta es el usuario y no la ficha: una ficha es por escuela, pero la
// cara es de la persona. Quien cursa con dos profesores sube la foto una vez.
//
// El depósito es público, así que la dirección se arma sin firmar nada. Cada
// archivo lleva un nombre nuevo en vez de pisar al anterior: reemplazar una
// imagen por otra con el mismo nombre deja a los navegadores mostrando la
// vieja durante horas.
// ---------------------------------------------------------------------------
export const FOTO_MAX_MB = 8;

export async function subirMiFoto(archivo: Blob): Promise<string> {
  const { data: usuario } = await supabase.auth.getUser();
  const id = usuario.user?.id;
  if (!id) throw new Error(SESION_VENCIDA);
  const ruta = `${id}/${idUnico()}.jpg`;
  const { error } = await supabase.storage
    .from('avatares')
    .upload(ruta, archivo, { contentType: 'image/jpeg' });
  if (error) throw new Error(errorDeDatos(error));
  return supabase.storage.from('avatares').getPublicUrl(ruta).data.publicUrl;
}


// ---------------------------------------------------------------------------
// MI CORREO Y MI CONTRASEÑA  (migración 0030)
//
// El correo de la ficha lo escribió el profesor al anotar al alumno, y la
// función actualizar_mi_ficha lo evita a propósito: si el alumno pudiera
// escribir ahí lo que quisiera, podría ponerse el correo de otra persona y
// quedarse con las invitaciones dirigidas a esa persona.
//
// Cambiarlo de verdad es otra cosa: Supabase le manda un enlace a la dirección
// nueva y no la cambia hasta que lo abre. Recién después su token trae esa
// dirección, firmada. sincronizar_mi_correo() la copia a sus fichas leyéndola
// del token, no de un parámetro: no hay nada que falsificar.
// ---------------------------------------------------------------------------
export async function cambiarMiCorreo(correo: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ email: correo.trim() });
  if (error) throw new Error(errorDeCuenta(error));
}

export async function cambiarMiClave(clave: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password: clave });
  if (error) throw new Error(errorDeCuenta(error));
}

// Devuelve cuántas fichas quedaron al día. Se llama al entrar: el alumno
// confirma el correo nuevo desde su casilla, no desde la app, así que cuando
// vuelve acá el cambio ya pasó y nadie se lo avisó a las fichas.
export async function sincronizarMiCorreo(): Promise<number> {
  const { data, error } = await supabase.rpc('sincronizar_mi_correo');
  if (error) throw new Error(errorDeDatos(error));
  return Number(data ?? 0);
}


// ---------------------------------------------------------------------------
// MIS ASISTENCIAS
//
// Las de esta ficha y nada más. Va con las dos condiciones —el espacio Y la
// ficha— por la misma razón que el resto de este archivo: el candado define
// el techo de lo visible, no la pertenencia. Un alumno con ficha en dos
// escuelas puede VER las dos, y preguntar sin acotar le mezclaría las clases
// de bachata con las de yoga en un solo número.
//
// El profe puede no haber marcado nada. Eso no es "faltó": es una clase sin
// registrar, y la pantalla que use esto tiene que poder decir la diferencia.
// ---------------------------------------------------------------------------
export type MiAsistencia = {
  session_id: string;
  status: 'present' | 'absent' | 'excused';
};

export async function misAsistencias(ficha: MiFicha): Promise<MiAsistencia[]> {
  const { data, error } = await supabase
    .from('attendance')
    .select('session_id, status')
    .eq('tenant_id', ficha.tenant_id)
    .eq('student_id', ficha.id);
  if (error) throw new Error(errorDeDatos(error));
  return (data ?? []) as unknown as MiAsistencia[];
}
