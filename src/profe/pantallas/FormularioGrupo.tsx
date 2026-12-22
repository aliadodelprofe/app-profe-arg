// ============================================================================
// Alta y edición de un grupo — el mismo formulario para las dos cosas.
//
// Son el mismo formulario a propósito: si crear y editar fueran dos pantallas
// distintas, cualquier campo nuevo habría que acordarse de agregarlo dos veces,
// y tarde o temprano uno de los dos se queda atrás.
// ============================================================================
import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  crearGrupo, editarGrupo, NOMBRE_DIA, plata,
  traerAlumnos, crearAlumno, inscribir, precioDelGrupo, crearClases, traerDisciplinas,
  traerClases, editarClase, esDeUnSoloDia,
} from '../datos';
import type { Espacio, Grupo, Formato, DatosGrupo, DatosHorario, ModoCobro } from '../datos';
import {
  Aviso, Campo, Texto, Selector, Opciones, BotonSecundario, useCarga, claseOpcion,
} from '../../comun/ui';
import { Acciones, Agregado, Bloque, Elegir, Nota, Pregunta } from '../../comun/Formulario';
import { compararFormas, clasesPorAnioDe, MESES_POR_ANIO } from '../../comun/precios';
import { duracionEnPalabras, diaSemana } from '../../comun/fechas';

export default function FormularioGrupo({
  espacio,
  grupo,
  alCerrar,
  alGuardar,
}: {
  espacio: Espacio;
  // Sin grupo, es un alta.
  grupo?: Grupo;
  alCerrar: () => void;
  alGuardar: (g: Grupo) => void;
}) {
  const [nombre, setNombre] = useState(grupo?.name ?? '');
  const [formato, setFormato] = useState<Formato>(grupo?.format ?? 'regular');
  const [nivel, setNivel] = useState(grupo?.level ?? '');
  // De qué es este grupo. Solo se pregunta si la escuela da más de una cosa:
  // al que da bachata y nada más, preguntárselo en cada grupo es hacerle
  // repetir lo que ya dijo una vez.
  const catalogo = useCarga(() => traerDisciplinas(), []);
  const deLaEscuela = (catalogo.datos?.disciplinas ?? []).filter((d) =>
    espacio.disciplinas.some((a) => a.slug === d.slug));
  const [actividad, setActividad] = useState(
    grupo?.discipline_slug ?? (espacio.disciplinas.length === 1 ? espacio.disciplinas[0].slug : ''),
  );
  const [estudio, setEstudio] = useState(grupo?.venue ?? '');
  const [direccion, setDireccion] = useState(grupo?.address ?? '');
  const [cupo, setCupo] = useState(grupo?.capacity?.toString() ?? '');
  const [desde, setDesde] = useState(grupo?.start_date ?? '');
  const [hasta, setHasta] = useState(grupo?.end_date ?? '');
  const [porClase, setPorClase] = useState(grupo?.price_per_session?.toString() ?? '');
  const [porMes, setPorMes] = useState(grupo?.price_per_period?.toString() ?? '');
  const [pagoUnico, setPagoUnico] = useState(grupo?.price_one_time?.toString() ?? '');
  // El horario es una LISTA desde la 0034: un taller puede ser martes y jueves,
  // con horas distintas. Los tres campos de abajo son el renglón que se está
  // escribiendo; `horarios` es lo que ya se agregó.
  const [horarios, setHorarios] = useState<DatosHorario[]>(
    (grupo?.horarios ?? []).map((h) => ({
      weekday: h.weekday,
      start_time: h.start_time,
      duration_min: h.duration_min,
      por_mes: h.por_mes,
    })),
  );
  const [dia, setDia] = useState<string>('');
  const [hora, setHora] = useState('');
  const [duracion, setDuracion] = useState('');
  // Cuántas veces por mes se da ESE día. Vacío = todas las semanas, que es lo
  // normal y por eso es lo que viene puesto.
  const [cada, setCada] = useState('');
  const [online, setOnline] = useState(grupo?.online ?? false);
  const [enlace, setEnlace] = useState(grupo?.meeting_url ?? '');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  // --------------------------------------------------------------------
  // EL ALUMNO DE LA PARTICULAR
  //
  // Una particular es una ficha por arreglo, así que crear la ficha y no
  // decir de quién es deja a la mitad algo que es una sola cosa. Se pregunta
  // acá y se anota en el mismo guardado.
  //
  // Solo al CREAR. Editar una particular es cambiarle el horario o el precio;
  // cambiar de alumno sería otra particular.
  // --------------------------------------------------------------------
  // Una particular puede ser uno a uno o un grupito: una pareja, un trío que
  // comparte la hora. Por eso es una LISTA y no un alumno. El cupo sale de
  // acá —es cuánta gente hay— y no de un número aparte que puede contradecirla.
  type Participante = { alumnoId: string | null; nombre: string; email: string };
  const alumnos = useCarga(() => traerAlumnos(espacio.id), [espacio.id]);
  const [participantes, setParticipantes] = useState<Participante[]>([]);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoEmail, setNuevoEmail] = useState('');

  // "Juan", "Juan y María", "Juan, María y Pedro".
  function enLista(ps: Participante[]) {
    const ns = ps.map((x) => x.nombre.trim()).filter(Boolean);
    if (ns.length === 0) return '';
    if (ns.length === 1) return ns[0];
    return ns.slice(0, -1).join(', ') + ' y ' + ns[ns.length - 1];
  }

  // El nombre del grupo se arma solo mientras no lo toques a mano.
  function conParticipantes(siguiente: Participante[]) {
    setParticipantes(siguiente);
    setNombre((n) =>
      !n || n.startsWith('Particular — ')
        ? (siguiente.length ? `Particular — ${enLista(siguiente)}` : '')
        : n,
    );
  }

  function sumarExistente(id: string) {
    const a = (alumnos.datos ?? []).find((x) => x.id === id);
    if (!a || participantes.some((x) => x.alumnoId === a.id)) return;
    conParticipantes([...participantes, { alumnoId: a.id, nombre: a.full_name, email: '' }]);
  }

  function sumarNuevo() {
    if (!nuevoNombre.trim() || !nuevoEmail.trim()) return;
    conParticipantes([
      ...participantes,
      { alumnoId: null, nombre: nuevoNombre.trim(), email: nuevoEmail.trim() },
    ]);
    setNuevoNombre('');
    setNuevoEmail('');
  }

  // --------------------------------------------------------------------
  // CÓMO SE ARMAN LAS FECHAS
  //
  // No es una columna nueva: es cómo se lee la combinación de día fijo y
  // fecha de fin, que ya existen. Se expone como una pregunta porque es LA
  // pregunta de una formación —"¿esto es un workshop, un taller de cuatro
  // semanas, o fechas sueltas?"— y pedirla como "día fijo (opcional)" obliga
  // al profesor a traducir él su propio producto.
  //
  //   un taller      → un solo día.   sin día fijo, arranca = termina
  //   varias clases  → un programa.    con fin; con o sin día fijo
  //
  // Eran tres y ahora son dos, y la que se fue —"fechas sueltas"— no era una
  // tercera forma: era la misma de varias clases sin día fijo. Preguntarla
  // como opción propia obligaba a elegir entre dos cosas que no se excluyen
  // ("es semanal" y "son fechas sueltas" responden preguntas distintas).
  // Ahora el día fijo se pregunta adentro, que es donde vive: define si las
  // clases se crean solas o las cargás vos, no qué producto es.
  // --------------------------------------------------------------------
  // --------------------------------------------------------------------
  // CÓMO SE DA UNA PARTICULAR
  //
  // Son dos productos distintos y hasta ahora la app los trataba igual, con
  // un "días y horarios (opcional)" que el profesor tenía que interpretar:
  //
  //   fijas   — todos los martes de 15 a 16, sin fecha de fin. Las clases se
  //             generan solas, como un grupo regular.
  //   pedido  — "quiero cuatro clases". Las fechas se acuerdan y se cargan a
  //             mano, y NADA se genera solo: cuando se terminan, se terminan.
  //
  // Vacío-o-lleno decía lo mismo pero no lo preguntaba, y un campo opcional
  // no es una decisión: es un campo que te olvidás de llenar.
  // --------------------------------------------------------------------
  type Ritmo = 'fijas' | 'pedido';
  const [ritmo, setRitmo] = useState<Ritmo>(
    grupo ? ((grupo.horarios ?? []).length > 0 ? 'fijas' : 'pedido') : 'fijas',
  );
  // Las fechas sueltas del paquete, mientras se está creando.
  const [fechas, setFechas] = useState<string[]>([]);
  const [fecha1, setFecha1] = useState('');

  type Forma = 'unico' | 'varias';
  const formaInicial: Forma =
    grupo && esDeUnSoloDia(grupo) ? 'unico' : 'varias';
  const [forma, setForma] = useState<Forma>(formaInicial);

  // --------------------------------------------------------------------
  // LA CLASE DE UN SOLO DÍA
  //
  // Un taller de un día ES una clase, así que se crea con él. Antes se pedía el
  // día y nada más: el grupo quedaba hecho y vacío, el alumno no veía a qué hora
  // era y no había dónde tomar asistencia hasta que el profe se diera cuenta.
  //
  // Al editar se corrige ESA clase en vez de sumar otra. Si no tiene ninguna —los
  // talleres creados antes de esto— se crea. Y si tiene varias, un taller de
  // mañana y tarde, no se toca ninguna: no hay forma de saber cuál se quiso mover.
  //
  // La hora y la duración salen de la clase hasta que el profe las toca. No son las
  // mismas de `hora` y `duracion`, que son el renglón del día fijo a medio escribir.
  // --------------------------------------------------------------------
  const yaCargadas = useCarga(
    () => (grupo ? traerClases(grupo.id) : Promise.resolve([])), [grupo?.id],
  );
  const laUnica = yaCargadas.datos?.length === 1 ? yaCargadas.datos[0] : null;
  const variasCargadas = (yaCargadas.datos?.length ?? 0) > 1;
  const [horaTocada, setHoraTocada] = useState<string | null>(null);
  const [duracionTocada, setDuracionTocada] = useState<string | null>(null);
  const horaDelDia = horaTocada ?? laUnica?.start_time?.slice(0, 5) ?? '';
  const duracionDelDia = duracionTocada ?? laUnica?.duration_min?.toString() ?? '';

  const esRegular = formato === 'regular';
  const esFormacion = formato === 'cycle';
  const esParticular = formato === 'private';
  const esDeUnDia = esFormacion && forma === 'unico';

  // El día fijo lo pide el regular siempre, la formación solo si es semanal, y
  // la particular solo si elegiste que sea fija.
  const pideDiaFijo = esRegular || (esFormacion && forma === 'varias')
    || (esParticular && ritmo === 'fijas');
  // Y las fechas a dedo, solo la particular por pedido mientras se crea.
  const pideFechas = esParticular && ritmo === 'pedido' && !grupo;
  // El precio del paquete: una formación, o una particular por pedido.
  const pidePaquete = esFormacion || (esParticular && ritmo === 'pedido');

  // LO QUE QUEDÓ ESCRITO SIN SUMAR, SE SUMA SOLO.
  //
  // Un día, una fecha o un alumno se arman en un recuadro y se agregan a una lista.
  // Quien tiene uno solo lo completa y toca "Crear grupo", que es lo lógico, y la
  // app le contestaba que le había faltado tocar un botón. Ahora lo escrito cuenta;
  // el botón queda para cuando hay más de uno.
  //
  // Y sin duración no está completo: es lo que le dice al alumno a qué hora sale y a
  // la app cuándo la clase terminó. Sin ella se suponía una hora.
  const escrito: DatosHorario | null = dia !== '' && hora && Number(duracion) > 0
    ? {
        weekday: Number(dia),
        start_time: hora,
        duration_min: Number(duracion),
        por_mes: cada ? Number(cada) : null,
      }
    : null;
  const conHorario = (hs: DatosHorario[], n: DatosHorario | null) =>
    (!n || hs.some((h) => h.weekday === n.weekday && h.start_time?.slice(0, 5) === n.start_time)
      ? hs
      : [...hs, n].sort(
          (a, b) => a.weekday - b.weekday || (a.start_time ?? '').localeCompare(b.start_time ?? ''),
        ));
  const todosLosHorarios = pideDiaFijo ? conHorario(horarios, escrito) : [];
  const todasLasFechas = fecha1 && !fechas.includes(fecha1) ? [...fechas, fecha1].sort() : fechas;
  const todos: Participante[] = nuevoNombre.trim() && nuevoEmail.trim()
    ? [...participantes, { alumnoId: null, nombre: nuevoNombre.trim(), email: nuevoEmail.trim() }]
    : participantes;

  // El recuadro para otro día. Abierto si todavía no hay ninguno; si no, se pide.
  const [sumandoDia, setSumandoDia] = useState(horarios.length === 0);

  // "mar 12/11" — corto porque son chips y entran varios en una fila.
  function fechaCorta(iso: string) {
    const [, m, d] = iso.split('-');
    return `${diaSemana(iso).slice(0, 3)} ${d}/${m}`;
  }

  function sumarFecha() {
    if (!fecha1 || fechas.includes(fecha1)) return;
    setFechas((xs) => [...xs, fecha1].sort());
    setFecha1('');
  }

  function agregarHorario() {
    if (!escrito) return;
    setHorarios((hs) => conHorario(hs, escrito));
    setDia('');
    setHora('');
    setSumandoDia(false);
  }

  // Dónde se da. Un grupo online no tiene sala —de cualquier formato: una
  // regular por videollamada es tan común como una particular, y un taller
  // puede darse entero a distancia—. La base ya lo permitía desde la 0032; lo
  // que faltaba era que el formulario lo preguntara.
  const pideLugar = !online;
  // La sala es obligatoria cuando es presencial y hay varios alumnos: ahí el
  // dato no es un detalle, es cómo llegan.
  const lugarObligatorio = (esRegular || esFormacion) && !online;

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError(null);

    // Las validaciones que no puede hacer el navegador solo, con el mensaje
    // diciendo QUÉ falta y no "completá los campos obligatorios".
    const falta = (() => {
      if (esFormacion && forma === 'unico' && !desde) {
        return 'Falta qué día es.';
      }
      if (esDeUnDia && !variasCargadas && !horaDelDia) {
        return 'Falta a qué hora es.';
      }
      if (esDeUnDia && !variasCargadas && !duracionDelDia) {
        return 'Falta cuánto dura.';
      }
      if (pideFechas && todasLasFechas.length > 0 && (!hora || !duracion)) {
        return 'A las fechas les falta la hora o cuánto duran.';
      }
      if (esFormacion && forma === 'varias' && !hasta) {
        return 'Falta cuándo termina.';
      }
      if (esFormacion && forma === 'unico' && !pagoUnico) {
        return 'Falta el precio.';
      }
      if (esFormacion && forma === 'varias' && !porClase && !pagoUnico) {
        return 'Poné al menos un precio: por clase, todo junto, o los dos.';
      }
      if (esParticular && ritmo === 'pedido' && !porClase && !pagoUnico) {
        return 'Poné al menos un precio: por clase, todo junto, o los dos.';
      }
      if (!pidePaquete && !porClase && !porMes) {
        return 'Poné al menos un precio: por clase, por mes, o los dos.';
      }
      if (!grupo && esParticular && (nuevoNombre.trim() !== '') !== (nuevoEmail.trim() !== '')) {
        return nuevoNombre.trim()
          ? 'Falta el correo de ese alumno: es con lo que entra a ver sus clases y sus pagos.'
          : 'Falta el nombre de ese alumno.';
      }
      if (!grupo && esParticular && todos.length === 0) {
        return 'Falta decir para quién es: elegí o cargá al menos un alumno.';
      }
      // Solo si el bloque está a la vista: un día a medio escribir que después
      // escondiste al cambiar de formato no es un error, es algo que ya no existe.
      if (pideDiaFijo && dia !== '' && !hora) return 'Elegiste un día pero falta la hora.';
      if (pideDiaFijo && dia !== '' && !duracion) return 'Elegiste un día pero falta cuánto dura la clase.';
      if (pideDiaFijo && dia === '' && hora && sumandoDia) return 'Pusiste una hora pero falta el día.';
      if (esRegular && todosLosHorarios.length === 0) {
        return 'Falta el día, la hora y cuánto dura: con eso las clases se crean solas todas las semanas.';
      }
      return null;
    })();

    if (falta) {
      setError(falta);
      setGuardando(false);
      return;
    }

    // Un encuentro único empieza y termina el mismo día: eso es lo que hace
    // que no se le genere nada después.
    const arranca = esFormacion && forma === 'unico' ? desde : (desde || null);
    const termina = esFormacion
      ? (forma === 'unico' ? desde : hasta || null)
      : null;

    const datos: DatosGrupo = {
      name: nombre.trim() || `Particular — ${enLista(todos)}`,
      format: formato,
      discipline_slug: actividad || null,
      level: esParticular ? null : (nivel.trim() || null),
      // En una particular el cupo ES la gente que estás anotando. Al editar
      // no se vuelve a preguntar, así que se respeta el que ya tenía.
      capacity: esParticular
        ? (grupo ? grupo.capacity : (todos.length || null))
        : (cupo ? Number(cupo) : null),
      start_date: arranca,
      end_date: termina,
      venue: pideLugar ? (estudio.trim() || null) : null,
      address: pideLugar ? (direccion.trim() || null) : null,
      horarios: todosLosHorarios,
      price_per_session: porClase ? Number(porClase) : null,
      // Lo que no se pregunta no se guarda. Una formación y una particular
      // por pedido no tienen cuota mensual: dejar un precio viejo ahí sería
      // ofrecerle al alumno una forma de pago que la pantalla no muestra.
      price_per_period: !pidePaquete && porMes ? Number(porMes) : null,
      price_one_time: pidePaquete && pagoUnico ? Number(pagoUnico) : null,
      online,
      meeting_url: online ? (enlace.trim() || null) : null,
    };

    try {
      const g = grupo
        ? await editarGrupo(grupo.id, datos)
        : await crearGrupo(espacio.id, datos);

      // Y si es una particular nueva, se anota a toda la gente de una. La
      // forma de cobro es la primera que tenga precio: en una particular hay
      // una sola cargada casi siempre, y preguntarla sería preguntar algo con
      // una sola respuesta posible.
      // Las fechas del paquete, antes de anotar a nadie: así el primer cargo
      // por clase ya tiene a qué clase apuntar.
      if (pideFechas && todasLasFechas.length > 0) {
        await crearClases(espacio.id, todasLasFechas.map((f) => ({
          group_id: g.id,
          date: f,
          start_time: hora,
          duration_min: Number(duracion),
          title: null,
        })));
      }

      if (esDeUnDia && !variasCargadas) {
        const cuando = {
          date: desde,
          start_time: horaDelDia,
          duration_min: Number(duracionDelDia),
        };
        if (!laUnica) {
          await crearClases(espacio.id, [{ group_id: g.id, title: null, ...cuando }]);
        } else if (
          laUnica.date !== cuando.date
          || laUnica.start_time?.slice(0, 5) !== cuando.start_time
          || laUnica.duration_min !== cuando.duration_min
        ) {
          await editarClase(laUnica.id, {
            title: laUnica.title, venue: laUnica.venue, address: laUnica.address, ...cuando,
          });
        }
      }

      if (!grupo && esParticular) {
        const modo = (['per_session', 'per_period', 'one_time'] as ModoCobro[])
          .find((m) => precioDelGrupo(g, m) !== null);

        for (const quien of todos) {
          const alumnoId =
            quien.alumnoId ??
            (await crearAlumno(espacio.id, {
              full_name: quien.nombre,
              email: quien.email || null,
            })).id;

          if (alumnoId && modo) {
            await inscribir(espacio.id, {
              group_id: g.id,
              student_id: alumnoId,
              billing_mode: modo,
            });
          }
        }
      }

      alGuardar(g);
    } catch (err) {
      setError((err as Error).message);
      setGuardando(false);
    }
  }

  // La comparación que el profesor no hace de cabeza.
  //
  // SOBRE EL TONO: acá no se le muestra cuánto "deja de facturar" con el
  // descuento. Es verdad y es inútil: lo único que logra es desalentarlo de
  // usar la herramienta que hace que el alumno se comprometa. Lo que sí se le
  // muestra es el precio por clase —que es lo que necesita para fijar el
  // número— y lo que recibe a cambio: cobros en fecha, todo el año, de alguien
  // que ya decidió quedarse.
  //
  // Y cuántas clases hay de verdad al año, que es lo que estaba faltando: un
  // martes y jueves a $15.000 cuesta $30.000 por semana viniendo suelto, y
  // un martes por medio cuesta $30.000 por MES. La cuenta contra 52 clavado
  // le decía al profesor que una cuota de $100.000 era cara cuando era un
  // 23% de descuento, y en el caso quincenal le diría lo contrario.
  const clasesAlAnio = clasesPorAnioDe(todosLosHorarios);
  const comparacion = compararFormas(
    Number(porClase) || null, Number(porMes) || null, clasesAlAnio,
  );
  const clasesAlMes = clasesAlAnio / MESES_POR_ANIO;

  // La cuenta que decide en un taller: ¿pagar el entero conviene o no? Si no
  // conviene, nadie lo va a elegir y el profesor no cobra nada por adelantado
  // — que es justamente para lo que puso ese precio.
  const ayudaDelTodo = (() => {
    const suelto = Number(porClase);
    const entero = Number(pagoUnico);
    if (!suelto || !entero) return 'Con los dos precios, cada alumno elige: clase a clase o todo junto.';
    const cuantas = Math.round((entero / suelto) * 10) / 10;
    return `Pagar todo junto le sale como ${cuantas} clases sueltas. Si son más que esas, le `
      + 'conviene, y a vos te entra la plata por adelantado.';
  })();

  const ayudaDelMes = (() => {
    if (!comparacion) return 'Con los dos precios, cada alumno elige cómo paga: por clase o por mes.';
    // Cuántas clases son, cuando el horario no es "una vez por semana": de ahí sale
    // el número que viene después, y sin eso parece sacado de la galera.
    const base = clasesAlAnio !== 52
      ? `Son ${Math.round(clasesAlMes * 10) / 10} clases por mes. `
      : '';
    // Cuando el precio no funciona, decirle cuál sí — no solo que está mal.
    if (!comparacion.conviene) {
      return base + 'Así la cuota le sale más que venir suelto, y nadie la va a elegir. Ponela por '
        + `debajo de ${plata(comparacion.cuotaSinDescuento)}.`;
    }
    return base + `Con la cuota cada clase le sale ${plata(comparacion.porClaseConCuota)}: un `
      + `${comparacion.porcentaje}% menos. A cambio, vos tenés el mes asegurado.`;
  })();

  const campoNombre = (
    <Campo
      etiqueta="Cómo se llama"
      ayuda={!grupo && esParticular ? 'Se arma solo con los nombres. Cambialo si querés.' : undefined}
    >
      <Texto
        required={!esParticular || Boolean(grupo)} value={nombre}
        placeholder={esParticular ? `Particular — ${enLista(todos) || 'Juan'}` : 'Principiantes, martes'}
        onChange={(e) => setNombre(e.target.value)}
      />
    </Campo>
  );

  // Obligatoria sólo cuando hay un día al que ponerle: una formación puede no tener día
  // fijo, y una particular por pedido se puede crear antes de acordar las fechas.
  const hayDia = pideFechas ? todasLasFechas.length > 0 : dia !== '';
  const campoDuracion = (
    <Campo etiqueta="Duración (min)" ayuda={duracionEnPalabras(Number(duracion)) ?? undefined}>
      <Texto
        type="number" min="15" step="15" required={hayDia} value={duracion} placeholder="60"
        onChange={(e) => setDuracion(e.target.value)}
      />
    </Campo>
  );

  return (
    <form onSubmit={guardar} className="flex flex-col">

      {/* ---------------------------------------------------------- QUÉ ES */}
      <Bloque>
        {!(esParticular && !grupo) && campoNombre}

        {/* Con una sola actividad en la escuela no aparece: ya está respondido y
            el valor se guarda igual. */}
        {deLaEscuela.length > 1 && (
          <Pregunta etiqueta="De qué es">
            <div className="flex flex-wrap gap-2">
              {deLaEscuela.map((d) => {
                const puesta = actividad === d.slug;
                return (
                  <button
                    key={d.slug}
                    type="button"
                    aria-pressed={puesta}
                    onClick={() => setActividad(puesta ? '' : d.slug)}
                    className={claseOpcion(puesta)}
                  >
                    {d.name}
                  </button>
                );
              })}
            </div>
          </Pregunta>
        )}

        <Elegir<Formato>
          etiqueta="Qué tipo de grupo es"
          valor={formato}
          alElegir={setFormato}
          opciones={[
            { valor: 'regular', titulo: 'Regular', detalle: 'Todas las semanas, sin fecha de fin. La gente entra y sale.' },
            { valor: 'cycle', titulo: 'Formación', detalle: 'Con principio y fin: un taller, un curso de dos meses.' },
            { valor: 'private', titulo: 'Particular', detalle: 'Para una persona o un grupito, con su horario y su precio.' },
          ]}
        />
      </Bloque>

      {/* --------------------------------------------------- PARA QUIÉN ES
          Va antes del horario y del precio porque es lo primero que define una
          particular: "Particular — Juan" es de Juan. */}
      {!grupo && esParticular && (
        <Bloque titulo="Para quién es" bajada="Uno, o los que compartan la hora. Cada uno paga el precio que pongas abajo.">
          {participantes.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {participantes.map((x, i) => (
                <Agregado
                  key={x.alumnoId ?? `nuevo-${i}`}
                  alSacar={() => conParticipantes(participantes.filter((_, j) => j !== i))}
                >
                  {x.nombre}{x.alumnoId === null ? ' (nuevo)' : ''}
                </Agregado>
              ))}
            </div>
          )}

          {/* El select vuelve a "Elegí…" porque no es un valor elegido, es una
              acción. Sin nadie en la escuela no hay a quién elegir. */}
          {(alumnos.datos ?? []).length > 0 && (
            <Campo etiqueta="Alguien que ya tenés">
              <Selector
                value=""
                onChange={(e) => { if (e.target.value) sumarExistente(e.target.value); }}
              >
                <option value="">Elegí de tu escuela…</option>
                {(alumnos.datos ?? [])
                  .filter((a) => !participantes.some((x) => x.alumnoId === a.id))
                  .map((a) => (
                    <option key={a.id} value={a.id}>{a.full_name}</option>
                  ))}
              </Selector>
            </Campo>
          )}

          <div className="flex flex-col gap-3 rounded-2xl bg-fondo p-4">
            <p className="text-sm font-semibold text-tinta">Alguien nuevo</p>
            <Campo etiqueta="Nombre">
              <Texto value={nuevoNombre} placeholder="Juan Pérez" onChange={(e) => setNuevoNombre(e.target.value)} />
            </Campo>
            <Campo etiqueta="Correo" ayuda="Con este correo entra a ver sus clases y su cuenta.">
              <Texto
                type="email" value={nuevoEmail}
                onChange={(e) => setNuevoEmail(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); sumarNuevo(); } }}
              />
            </Campo>
            <BotonSecundario
              type="button" onClick={sumarNuevo} className="w-full"
              disabled={!nuevoNombre.trim() || !nuevoEmail.trim()}
            >
              Agregar y sumar a otro
            </BotonSecundario>
          </div>

          {campoNombre}
        </Bloque>
      )}

      {/* ---------------------------------------------------------- CUÁNDO */}
      <Bloque titulo="Cuándo es">
        {esFormacion && (
          <Pregunta etiqueta="Cuánto dura">
            <Opciones<Forma>
              valor={forma}
              alElegir={setForma}
              opciones={[
                { valor: 'unico', texto: 'Un solo día' },
                { valor: 'varias', texto: 'Varias clases' },
              ]}
            />
          </Pregunta>
        )}

        {/* La pregunta que decide si esta particular se mantiene sola o se agota. */}
        {esParticular && (
          <Elegir<Ritmo>
            etiqueta="Cómo se dan"
            valor={ritmo}
            alElegir={setRitmo}
            opciones={[
              { valor: 'fijas', titulo: 'Siempre el mismo día', detalle: 'Las clases se crean solas, sin fecha de fin.' },
              { valor: 'pedido', titulo: 'Por pedido', detalle: 'Acuerdan las fechas y las cargás vos. Cuando se terminan, se terminan.' },
            ]}
          />
        )}

        {/* Las fechas de una formación definen el producto, y además son lo que hace
            que las clases dejen de generarse solas cuando termina. */}
        {esDeUnDia && (
          <>
            <Campo etiqueta="Qué día es">
              <Texto type="date" required value={desde} onChange={(e) => setDesde(e.target.value)} />
            </Campo>
            {variasCargadas ? (
              <Nota>
                Este grupo ya tiene {yaCargadas.datos?.length} clases cargadas. El día y la hora de
                cada una se cambian desde la clase.
              </Nota>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <Campo etiqueta="Hora">
                    <Texto
                      type="time" required value={horaDelDia}
                      onChange={(e) => setHoraTocada(e.target.value)}
                    />
                  </Campo>
                  <Campo
                    etiqueta="Duración (min)"
                    ayuda={duracionEnPalabras(Number(duracionDelDia)) ?? undefined}
                  >
                    <Texto
                      type="number" min="15" step="15" required value={duracionDelDia} placeholder="120"
                      onChange={(e) => setDuracionTocada(e.target.value)}
                    />
                  </Campo>
                </div>
                {!laUnica && (
                  <p className="text-xs leading-relaxed text-tenue">
                    La clase se crea sola, con ese día y esa hora.
                  </p>
                )}
              </>
            )}
            {yaCargadas.error && <Aviso>{yaCargadas.error}</Aviso>}
          </>
        )}
        {esFormacion && forma === 'varias' && (
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Arranca">
              <Texto type="date" required value={desde} onChange={(e) => setDesde(e.target.value)} />
            </Campo>
            <Campo etiqueta="Termina">
              <Texto type="date" required value={hasta} onChange={(e) => setHasta(e.target.value)} />
            </Campo>
          </div>
        )}

        {/* LAS FECHAS DE UNA PARTICULAR POR PEDIDO. La hora y la duración son las
            mismas para todas: pedir tres campos por fecha para cuatro fechas es
            pedir doce. Si una va a otro horario se corrige después. */}
        {pideFechas && (
          <>
            {fechas.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {fechas.map((f) => (
                  <Agregado key={f} alSacar={() => setFechas((xs) => xs.filter((x) => x !== f))}>
                    {fechaCorta(f)}
                  </Agregado>
                ))}
              </div>
            )}
            <div className="flex flex-col gap-3 rounded-2xl bg-fondo p-4">
              <div className="grid grid-cols-2 gap-3">
                <Campo etiqueta="Hora">
                  <Texto type="time" required={hayDia} value={hora} onChange={(e) => setHora(e.target.value)} />
                </Campo>
                {campoDuracion}
              </div>
              <Campo etiqueta="Fecha">
                <Texto
                  type="date" value={fecha1}
                  onChange={(e) => setFecha1(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); sumarFecha(); } }}
                />
              </Campo>
              <BotonSecundario type="button" onClick={sumarFecha} disabled={!fecha1} className="w-full">
                Agregar y sumar otra fecha
              </BotonSecundario>
            </div>
            <p className="text-xs leading-relaxed text-tenue">
              Si todavía no las acordaron, creala igual y cargalas después desde el grupo.
            </p>
          </>
        )}

        {/* EL HORARIO ES UNA LISTA. Un taller de martes y jueves son dos encuentros
            semanales, cada uno con su hora. Con uno ya puesto el recuadro se
            esconde: casi todos los grupos tienen uno solo. */}
        {pideDiaFijo && (
          <>
            {horarios.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {horarios.map((h) => (
                  <Agregado
                    key={`${h.weekday}-${h.start_time}`}
                    alSacar={() => {
                      const quedan = horarios.filter(
                        (x) => !(x.weekday === h.weekday && x.start_time === h.start_time),
                      );
                      setHorarios(quedan);
                      if (quedan.length === 0) setSumandoDia(true);
                    }}
                  >
                    {NOMBRE_DIA[h.weekday]} {h.start_time?.slice(0, 5)}
                    {` · ${duracionEnPalabras(h.duration_min) ?? 'sin duración'}`}
                    {h.por_mes ? ` · ${h.por_mes} por mes` : ''}
                  </Agregado>
                ))}
              </div>
            )}

            {sumandoDia ? (
              <div className="flex flex-col gap-3 rounded-2xl bg-fondo p-4">
                <div className="grid grid-cols-2 gap-3">
                  <Campo etiqueta={esFormacion ? 'Día fijo (opcional)' : 'Día'}>
                    <Selector value={dia} onChange={(e) => setDia(e.target.value)}>
                      <option value="">Elegí</option>
                      {/* La semana empieza el lunes, aunque la base cuente desde el domingo. */}
                      {[1, 2, 3, 4, 5, 6, 0].map((i) => (
                        <option key={i} value={i}>{NOMBRE_DIA[i]}</option>
                      ))}
                    </Selector>
                  </Campo>
                  <Campo etiqueta="Hora">
                    <Texto type="time" required={hayDia} value={hora} onChange={(e) => setHora(e.target.value)} />
                  </Campo>
                </div>
                {campoDuracion}

                {/* "Los martes" y "un martes por medio" son el mismo día y la misma
                    hora. Sin preguntarlo, al que pactó dos por mes le aparecían
                    cuatro clases y cuatro cobros. */}
                <Campo
                  etiqueta="Cada cuánto"
                  ayuda={cada === '1'
                    ? 'La primera de cada mes.'
                    : cada === '2'
                      ? 'La primera y la tercera de cada mes.'
                      : cada === '3'
                        ? 'Las primeras tres de cada mes.'
                        : cada === '4'
                          ? 'Si el mes trae una quinta, esa no se da ni se cobra.'
                          : 'Cuatro o cinco clases, según el mes.'}
                >
                  <Selector value={cada} onChange={(e) => setCada(e.target.value)}>
                    <option value="">Todas las semanas</option>
                    <option value="4">4 por mes, nunca 5</option>
                    <option value="3">3 por mes</option>
                    <option value="2">2 por mes, una por medio</option>
                    <option value="1">1 por mes</option>
                  </Selector>
                </Campo>

                <BotonSecundario type="button" onClick={agregarHorario} disabled={!escrito} className="w-full">
                  Agregar y sumar otro día
                </BotonSecundario>
              </div>
            ) : (
              <BotonSecundario type="button" onClick={() => setSumandoDia(true)} className="w-full">
                Sumar otro día
              </BotonSecundario>
            )}

            <p className="text-xs leading-relaxed text-tenue">
              {esFormacion
                ? 'Con día fijo las clases se crean solas. Sin día, las cargás vos desde el grupo.'
                : 'Las clases se crean solas hasta fin del mes que viene. Si un día no se da, cancelás esa.'}
            </p>
          </>
        )}

        {!esFormacion && (
          <Campo etiqueta="Empieza (opcional)" ayuda="Dejalo vacío si ya viene andando.">
            <Texto type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
          </Campo>
        )}
      </Bloque>

      {/* ----------------------------------------------------- CUÁNTO SALE

          Cada formato se cobra de una manera y las otras no aplican:

            Un solo día       → entero. Por clase o por mes no quieren decir nada
                                cuando hay una sola clase.
            Varias clases, o una particular por pedido
                              → por clase o todo junto. NO por mes: un programa de
                                seis semanas no se factura en meses.
            Regular, o particular fija
                              → por clase o por mes, y lo elige el alumno. */}
      <Bloque titulo="Cuánto sale">
        {esFormacion && forma === 'unico' ? (
          <Campo etiqueta="Precio" ayuda="Se cobra entero, el día que el alumno se anota.">
            <Texto
              type="number" min="0" step="any" required value={pagoUnico} placeholder="15000"
              onChange={(e) => setPagoUnico(e.target.value)}
            />
          </Campo>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Campo etiqueta="Por clase">
                <Texto
                  type="number" min="0" step="any" value={porClase} placeholder="10000"
                  onChange={(e) => setPorClase(e.target.value)}
                />
              </Campo>
              {pidePaquete ? (
                <Campo etiqueta="Todo junto">
                  <Texto
                    type="number" min="0" step="any" value={pagoUnico} placeholder="70000"
                    onChange={(e) => setPagoUnico(e.target.value)}
                  />
                </Campo>
              ) : (
                <Campo etiqueta="Por mes">
                  <Texto
                    type="number" min="0" step="any" value={porMes} placeholder="32000"
                    onChange={(e) => setPorMes(e.target.value)}
                  />
                </Campo>
              )}
            </div>
            <Nota>{pidePaquete ? ayudaDelTodo : ayudaDelMes}</Nota>
          </>
        )}
      </Bloque>

      {/* ----------------------------------------------------------- DÓNDE
          Cualquier grupo puede ser online. La base rechaza una clase online con
          dirección, así que ahí se deja de pedir. */}
      <Bloque titulo="Dónde se da">
        <Opciones<'sala' | 'online'>
          valor={online ? 'online' : 'sala'}
          alElegir={(v) => setOnline(v === 'online')}
          opciones={[
            { valor: 'sala', texto: 'En una sala' },
            { valor: 'online', texto: 'Online' },
          ]}
        />
        {online && (
          <Campo etiqueta="Enlace (opcional)" ayuda="Meet, Zoom, lo que uses. Podés ponerlo después.">
            <Texto
              type="url" value={enlace} placeholder="https://meet.google.com/…"
              onChange={(e) => setEnlace(e.target.value)}
            />
          </Campo>
        )}
        {pideLugar && (
          <>
            <Campo etiqueta={lugarObligatorio ? 'Nombre del lugar' : 'Nombre del lugar (opcional)'}>
              <Texto
                required={lugarObligatorio} value={estudio} placeholder="Sala Norte"
                onChange={(e) => setEstudio(e.target.value)}
              />
            </Campo>
            <Campo
              etiqueta={lugarObligatorio ? 'Dirección' : 'Dirección (opcional)'}
              ayuda="Con esto tus alumnos abren el mapa y llegan."
            >
              <Texto
                required={lugarObligatorio} value={direccion} placeholder="Av. Corrientes 1234, CABA"
                onChange={(e) => setDireccion(e.target.value)}
              />
            </Campo>
          </>
        )}
      </Bloque>

      {/* En una particular no van: el nivel depende de quien la toma, y el cupo es
          la gente que se anotó arriba. */}
      {!esParticular && (
        <Bloque titulo="Para quién es">
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Nivel">
              <Texto required value={nivel} placeholder="Principiante" onChange={(e) => setNivel(e.target.value)} />
            </Campo>
            <Campo etiqueta="Cupo máximo">
              <Texto type="number" min="1" required value={cupo} placeholder="15" onChange={(e) => setCupo(e.target.value)} />
            </Campo>
          </div>
          <p className="-mt-1 text-xs leading-relaxed text-tenue">
            Si anotás a alguien con el grupo lleno, la app te avisa.
          </p>
        </Bloque>
      )}

      {error && <div className="mb-3"><Aviso>{error}</Aviso></div>}
      <Acciones
        texto={grupo ? 'Guardar cambios' : 'Crear grupo'} haciendo="Guardando…"
        trabajando={guardando} alCancelar={alCerrar}
        // Sin saber qué clases tiene, guardar podría crearle una repetida.
        deshabilitado={esDeUnDia && yaCargadas.datos === null}
      />
    </form>
  );
}
