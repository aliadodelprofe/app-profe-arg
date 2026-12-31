import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  traerInscripciones, traerClases, traerAlumnos, crearAlumno, inscribir, crearClase,
  editarClase, esDeUnSoloDia, moverDeDia, cambiarEstadoClase, lugarDe, linkMapa, crearClases,
  sumarDias, diaSemana, mesDe, asegurarClases, asegurarImputaciones, primerHorario,
  hoyISO, horarioDe,
  darDeBaja, volverAAnotar, quitarInscripcion, dejarLaEscuela, volverALaEscuela,
  traerFicha, editarFicha,
  mesEnPalabras, precioDe, precioDelGrupo, asegurarCargos,
  buscarPorCorreo, formasDelGrupo, mesQueArrancaLaCuota, mesSiguiente, ponerFormaDePago, sinNombre,
  nombreFormato, nombreCobro, plata,
  dejarDeDar, volverADar, noSeDaDesde, periodoDe, porAlumno, porMes, mesDeCorte, NOMBRE_MES,
} from '../datos';
import FormularioGrupo from './FormularioGrupo';
import Invitacion from './Invitacion';
import MePago from './MePago';
import Pausa from './Pausa';
import type { Invitado } from './Invitacion';
import { cuandoEntero } from '../cuando';
import { diaLocal, diaYMes, diaYMesCorto, duracionEnPalabras, mesCorto } from '../../comun/fechas';
import { Avance, claseEnlace, LaQueToca, MesPlegable, Panel, Rotulo } from '../../comun/Tarjetas';
import { Acciones, Agregado, Bloque, Elegir, Nota, Pregunta } from '../../comun/Formulario';
import type {
  Espacio, Grupo, Clase, Alumno, ModoCobro, DatosFicha,
  AlumnoDelGrupo,
} from '../datos';
import {
  Marco, Aviso, Vacio, Cargando, useCarga, Campo, Texto, Selector, Opciones,
  Boton, BotonSecundario, BarraAccion,
  Avatar, Partes, Portada, Subrayadas, Lista, Fila, Hoja, Esqueleto, ChipFecha, Desplegable,
} from '../../comun/ui';

export default function DetalleGrupo({
  espacio,
  grupo: grupoInicial,
  alVolver,
  alTomarAsistencia,
}: {
  espacio: Espacio;
  grupo: Grupo;
  alVolver: () => void;
  alTomarAsistencia: (clase: Clase) => void;
}) {
  // Copia local: si se edita el grupo acá adentro, la pantalla tiene que
  // reflejarlo sin volver a la lista.
  const [grupo, setGrupo] = useState(grupoInicial);
  const inscripciones = useCarga(() => traerInscripciones(grupo.id), [grupo.id]);
  const clases = useCarga(() => traerClases(grupo.id), [grupo.id]);

  // ------------------------------------------------------------------------
  // El horario fijo, en acción.
  //
  // Al abrir el grupo se completa lo que falte hasta fin del mes que viene.
  // Es lo que hace que un grupo regular no haya que cargarlo nunca más: se
  // mantiene solo. Lo que se crea se avisa, no se hace a escondidas.
  // ------------------------------------------------------------------------
  const [creadas, setCreadas] = useState<string[]>([]);
  const [cargosCreados, setCargosCreados] = useState(0);
  const [imputados, setImputados] = useState(0);
  const [revisado, setRevisado] = useState(false);
  const [errorGen, setErrorGen] = useState<string | null>(null);

  useEffect(() => {
    if (!clases.datos || revisado) return;
    setRevisado(true);
    // Primero las clases y después los cargos, en ese orden: el cargo del que
    // paga por clase apunta a la próxima clase, así que la clase tiene que
    // existir antes.
    asegurarClases(grupo.id)
      .then(async (nuevas) => {
        if (nuevas.length > 0) {
          setCreadas(nuevas);
          clases.recargar();
        }
        const cargos = await asegurarCargos(grupo.id);
        if (cargos > 0) setCargosCreados(cargos);
        // Y recién después, la plata que algún alumno tenga a favor se aplica a
        // esos cargos que acaban de nacer. La tarea nocturna hace lo mismo;
        // esto es para no tener que esperar hasta las 3 de la mañana.
        const aplicados = await asegurarImputaciones(espacio.id);
        if (aplicados > 0) setImputados(aplicados);
      })
      .catch((e: Error) => setErrorGen(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clases.datos, revisado]);

  // Cuántas clases tiene este mes. No cambia lo que se cobra —la cuota es fija
  // y el precio se piensa sobre 4,33 clases por mes, ver comun/precios.ts—
  // pero el profesor igual quiere saber al principio del mes si le tocan cinco.
  const mesActual = hoyISO().slice(0, 7);
  const cuantasEsteMes =
    clases.datos?.filter((c) => c.status === 'scheduled' && mesDe(c.date) === mesActual).length ?? 0;

  // Qué estoy mirando, y qué hoja está abierta. Antes todo esto eran cinco
  // banderas de "estoy editando X" que abrían formularios adentro de la
  // página y la empujaban para abajo.
  type Vista = 'alumnos' | 'clases' | 'info';
  const [vista, setVista] = useState<Vista>('alumnos');
  const [hoja, setHoja] = useState<null | 'editar' | 'anotar' | 'clase' | 'fechas' | 'dejar' | 'volver'>(null);
  // El que se acaba de anotar, mientras se le ofrece al profe el mensaje para
  // avisarle. Es el momento justo: lo tiene en la cabeza y en el chat abierto.
  const [recien, setRecien] = useState<Invitado | null>(null);

  // Una fila por persona, no por inscripción: ver porAlumno() en datos.ts.
  const gente = porAlumno(inscripciones.datos ?? [], hoyISO());
  const activos = gente.filter((g) => g.activo);
  const seFueron = gente.filter((g) => !g.activo);

  // Las cuatro novedades son lo mismo: lo que la app hizo sola al abrir el
  // grupo. Antes eran cuatro cajas apiladas que empujaban el contenido real
  // abajo del pliegue. Van juntas, en una.
  const novedades = [
    creadas.length > 0 &&
      // La última y no todas: con dos meses de un martes y jueves eran quince fechas.
      (creadas.length === 1
        ? `Se agregó la clase del ${diaYMesCorto(creadas[0], hoyISO())}.`
        : `Se agregaron ${creadas.length} clases, hasta el ${diaYMesCorto([...creadas].sort().at(-1)!, hoyISO())}.`),
    cargosCreados > 0 &&
      (cargosCreados === 1 ? 'Se creó 1 cobro nuevo.' : `Se crearon ${cargosCreados} cobros nuevos.`),
    imputados > 0 &&
      (imputados === 1
        ? 'Se descontó 1 pago que había a favor.'
        : `Se descontaron ${imputados} pagos que había a favor.`),
  ].filter(Boolean) as string[];

  // El profe lo dejó de dar (migración 0054). No es lo mismo que una formación que llegó a
  // su fecha: esa terminó sola, y no hay nada para volver a dar.
  const cerrado = grupo.status === 'ended';
  const hoy = hoyISO();
  const quedanPorDar =
    clases.datos?.filter((c) => c.status === 'scheduled' && c.date > hoy) ?? [];

  // Lo primero en cada pestaña, en su tarjeta.
  const avisos = (cerrado || errorGen || novedades.length > 0) && (
    <div className="mb-4">
      <Panel>
        {cerrado && (
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <p className="font-medium leading-snug text-tinta">
              Dejaste de dar este grupo el {diaYMes(grupo.ended_on!, hoy)}.
            </p>
            {!(grupo.end_date && grupo.end_date < hoy) && (
              <BotonSecundario onClick={() => setHoja('volver')}>Volver a darlo</BotonSecundario>
            )}
          </div>
        )}
        {(errorGen || novedades.length > 0) && (
          <div className="flex flex-col gap-2 text-sm leading-snug text-tinta">
            {errorGen && <Aviso>{errorGen}</Aviso>}
            {novedades.map((n) => <p key={n}>{n}</p>)}
          </div>
        )}
      </Panel>
    </div>
  );

  return (
    <Marco
      conAccion={vista !== 'info' && !cerrado}
      portada={
        <Portada
          titulo={grupo.name}
          bajada={[grupo.disciplina?.name, grupo.level, nombreFormato[grupo.format]]
            .filter(Boolean).join(' · ')}
          volver={{ texto: 'Grupos', alTocar: alVolver }}
          // Blanco: el celeste de siempre es el del encabezado.
          derecha={!cerrado && (
            <BotonSecundario className="!bg-panel shadow-apoyo" onClick={() => setHoja('editar')}>
              Editar
            </BotonSecundario>
          )}
        />
      }
    >
      {/* ------------------------------------------------------- las solapas */}
      <Subrayadas<Vista>
        deAdentro
        valor={vista}
        alElegir={setVista}
        opciones={[
          { id: 'alumnos', texto: 'Alumnos', cuantos: activos.length },
          { id: 'clases', texto: 'Clases', cuantos: clases.datos?.length },
          { id: 'info', texto: 'Info' },
        ]}
      />

      {/* ------------------------------------------------------------ alumnos */}
      {vista === 'alumnos' && (
        <>
          {avisos}
          {inscripciones.error && <Aviso>{inscripciones.error}</Aviso>}
          {!inscripciones.datos && !inscripciones.error && <Esqueleto />}
          {inscripciones.datos && gente.length === 0 && (
            <Vacio
              pasos={cerrado ? undefined : [
                ['Tocá "Anotar alumno"', 'Abajo de todo.'],
                ['Poné su correo', 'Es con el que va a entrar.'],
                ['Pasale la invitación', 'Te la damos escrita, para pegar en WhatsApp.'],
                ['El alumno hace el resto', 'Acepta, pone su nombre y elige cómo paga.'],
              ]}
            >
              {cerrado ? 'No había nadie anotado en este grupo.' : 'Todavía no hay nadie anotado.'}
            </Vacio>
          )}

          {/* Los que se fueron van aparte y al final: mezclados, había que leer
              renglón por renglón para saber quién viene. */}
          {[
            { titulo: null, personas: activos.filter((g) => !g.alumno.paused_at) },
            { titulo: 'En pausa', personas: activos.filter((g) => g.alumno.paused_at) },
            { titulo: 'Ya no cursan', personas: seFueron },
          ].filter((t) => t.personas.length > 0).map((t) => (
            <div key={t.titulo ?? 'cursan'}>
              {t.titulo && <Rotulo acotacion={t.personas.length}>{t.titulo}</Rotulo>}
              <Lista enPanel>
                {t.personas.map((g) => (
                  <FilaAlumno
                    key={g.alumno.id}
                    grupo={grupo}
                    persona={g}
                    arrancaLaCuota={mesQueArrancaLaCuota(clases.datos ?? [])}
                    alCambiar={inscripciones.recargar}
                  />
                ))}
              </Lista>
            </div>
          ))}
        </>
      )}

      {/* ------------------------------------------------------------- clases */}
      {vista === 'clases' && (
        <>
          {avisos}
          {!clases.datos?.length && (
            <Panel>
              {clases.error && <Aviso>{clases.error}</Aviso>}
              {!clases.datos && !clases.error && <Esqueleto />}
              {clases.datos?.length === 0 && (
                <Vacio>
                  Todavía no hay clases.{!cerrado && ' Cargalas con "Agregar clase", abajo de todo.'}
                </Vacio>
              )}
            </Panel>
          )}

          {clases.datos && clases.datos.length > 0 && (
            <ListaDeClases
              clases={clases.datos}
              grupo={grupo}
              alTomarAsistencia={alTomarAsistencia}
              alCambiar={(g) => { if (g) setGrupo(g); clases.recargar(); }}
            >
              {/* Abajo de las que vienen y no arriba: explica la lista, así que se lee
                  si hace falta. Arriba empujaba las clases fuera de la pantalla. */}
              {grupo.horarios.length > 0 && !cerrado && (
                <p className="text-pretty px-5 py-4 text-sm leading-snug text-tenue">
                  Se crean solas hasta fin del mes que viene.
                  {/* Más de cuatro POR DÍA de la semana: un grupo de martes y jueves
                      tiene ocho todos los meses y no hay nada que avisar. */}
                  {cuantasEsteMes > 4 * grupo.horarios.length && (
                    ` Este mes son ${cuantasEsteMes} clases.`
                    + (grupo.price_per_period !== null ? ' La cuota mensual no cambia.' : '')
                    + (grupo.price_per_session !== null
                      ? ' Al que paga por clase se le cobran todas.' : '')
                  )}
                </p>
              )}
            </ListaDeClases>
          )}
        </>
      )}

      {/* --------------------------------------------------------------- info */}
      {/* En su pestaña y no arriba de los alumnos: el día, el lugar y el precio el profe
          ya los sabe, y en el celular empujaban la lista hasta abajo de todo. */}
      {vista === 'info' && (
        <>
          {avisos}
          <Panel>
            <FichaDelGrupo
              grupo={grupo}
              anotados={inscripciones.datos ? activos.length : null}
              suClase={clases.datos?.length === 1 ? clases.datos[0] : undefined}
            />
          </Panel>
          {/* Abajo de todo y no en "Editar": no es un dato del grupo que se corrige, y se
              hace una vez. */}
          {!noSeDaDesde(grupo, hoy) && clases.datos && (
            <div className="mt-4 overflow-hidden rounded-2xl bg-panel shadow-apoyo">
              <Accion
                titulo="Dejar de dar este grupo"
                detalle="No se crean más clases ni se cobra nada más."
                onClick={() => setHoja('dejar')}
              />
            </div>
          )}
        </>
      )}

      {/* --------------------------------------------------------- las hojas */}
      {(hoja === 'dejar' || hoja === 'volver') && (
        <Hoja
          titulo={hoja === 'dejar' ? `Dejar de dar ${grupo.name}` : `Volver a dar ${grupo.name}`}
          alCerrar={() => setHoja(null)}
        >
          <DejarOVolver
            grupo={grupo}
            volver={hoja === 'volver'}
            quedan={quedanPorDar}
            alumnos={activos.length}
            alCerrar={() => setHoja(null)}
            alGuardar={(g) => { setHoja(null); setCreadas([]); setGrupo(g); clases.recargar(); }}
          />
        </Hoja>
      )}

      {hoja === 'editar' && (
        <Hoja titulo="Editar grupo" alCerrar={() => setHoja(null)}>
          <FormularioGrupo
            espacio={espacio}
            grupo={grupo}
            alCerrar={() => setHoja(null)}
            alGuardar={(g) => {
              setHoja(null);
              setGrupo(g);
              // El horario pudo cambiar: hay que volver a revisar qué falta.
              setRevisado(false);
              clases.recargar();
            }}
          />
        </Hoja>
      )}

      {hoja === 'anotar' && (
        <Hoja titulo="Anotar alumno" alCerrar={() => setHoja(null)}>
          <FormularioAlumno
            espacio={espacio}
            grupo={grupo}
            clases={clases.datos ?? []}
            yaInscriptos={activos.map((i) => i.alumno?.id).filter(Boolean) as string[]}
            alCerrar={() => setHoja(null)}
            alAnotar={(nuevo) => {
              setHoja(null);
              setRecien(nuevo);
              inscripciones.recargar();
              // Recién anotado ya tiene que deber lo que viene.
              setRevisado(false);
            }}
          />
        </Hoja>
      )}

      {recien && (
        <Hoja titulo={`${recien.nombre || recien.correo} ya está en el grupo`} alCerrar={() => setRecien(null)}>
          <div className="flex flex-col gap-3">
            <Invitacion invitado={recien} grupo={grupo.name} />
            <BotonSecundario type="button" className="w-full" onClick={() => setRecien(null)}>
              Listo
            </BotonSecundario>
            <p className="text-sm leading-snug text-tenue">
              Si preferís mandarlo después, lo encontrás tocando su nombre en la lista.
            </p>
          </div>
        </Hoja>
      )}

      {hoja === 'fechas' && (
        <Hoja titulo="Agregar varias fechas" alCerrar={() => setHoja(null)}>
          <FormularioFechas
            espacio={espacio}
            grupo={grupo}
            yaCargadas={clases.datos?.map((c) => c.date) ?? []}
            alCerrar={() => setHoja(null)}
            alCrear={() => { setHoja(null); clases.recargar(); }}
          />
        </Hoja>
      )}

      {hoja === 'clase' && (
        <Hoja titulo="Agregar una clase" alCerrar={() => setHoja(null)}>
          <FormularioDeClase
            grupo={grupo}
            alCerrar={() => setHoja(null)}
            alGuardar={async (datos) => {
              await crearClase(espacio.id, { group_id: grupo.id, ...datos });
              setHoja(null);
              clases.recargar();
            }}
          />
        </Hoja>
      )}

      {/* LA ACCIÓN, PEGADA ABAJO.
          
          Estos botones vivían arriba de la lista y desaparecían al tercer
          scroll: la acción principal de la pantalla dejaba de existir justo
          cuando terminabas de leer lo que te hacía falta para decidirla. Y
          cambian según la solapa, porque no es la misma pantalla: en Alumnos
          lo que hacés es anotar a alguien, en Clases es agregar una fecha.

          Sin número al costado: decía "6 alumnos, de 15 de cupo", que es lo que
          ya dice Info. En Info no hay barra: lo único para hacer ahí es editar, y ese
          botón está arriba. */}
      {vista !== 'info' && !cerrado && (
        <BarraAccion>
          {vista === 'alumnos' ? (
            <Boton onClick={() => setHoja('anotar')}>Anotar alumno</Boton>
          ) : (
            <>
              {!horarioDe(grupo) && (
                <BotonSecundario onClick={() => setHoja('fechas')}>Varias fechas</BotonSecundario>
              )}
              <Boton onClick={() => setHoja('clase')}>Agregar clase</Boton>
            </>
          )}
        </BarraAccion>
      )}
    </Marco>
  );
}

// ----------------------------------------------------------------------------
// Dejar de dar el grupo, y volver a darlo  (migración 0054)
//
// Dice qué va a pasar con cada cosa, porque de esto no se vuelve del todo: las clases que
// venían se borran.
// ----------------------------------------------------------------------------
function DejarOVolver({
  grupo, volver, quedan, alumnos, alCerrar, alGuardar,
}: {
  grupo: Grupo;
  volver: boolean;
  quedan: Clase[];
  alumnos: number;
  alCerrar: () => void;
  alGuardar: (g: Grupo) => void;
}) {
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const renglones = volver
    ? [
        alumnos > 0 && `${alumnos === 1 ? 'Vuelve con el alumno que tenía' : `Vuelve con sus ${alumnos} alumnos`}. Si alguno no sigue, dalo de baja antes.`,
        grupo.horarios.length > 0
          ? 'Las clases se crean solas, con el mismo día y hora.'
          : 'No tiene día fijo: las fechas las cargás vos.',
        alumnos > 0 && 'Se vuelve a cobrar como antes.'
          + (grupo.price_per_period !== null ? ' Al que paga por mes, también la cuota de este mes.' : ''),
      ]
    : [
        quedan.length > 0 && (quedan.length === 1
          ? 'Se borra la clase que quedaba.'
          : `Se borran las ${quedan.length} clases que quedaban.`)
          + (grupo.horarios.length === 0 ? ' Si volvés a darlo, las fechas las cargás de nuevo.' : ''),
        'Lo que ya te deben, lo siguen debiendo. Si alguien pagó una clase que no se va a dar, le queda a favor.',
        'Tus alumnos conservan lo que vieron. Acordate de avisarles.',
      ];

  async function guardar() {
    setTrabajando(true);
    setError(null);
    try {
      alGuardar(await (volver ? volverADar : dejarDeDar)(grupo.id));
    } catch (e) {
      setError((e as Error).message);
      setTrabajando(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <Aviso>{error}</Aviso>}
      <ul className="flex list-disc flex-col gap-2 pl-5 leading-snug text-tinta marker:text-tenue">
        {renglones.filter(Boolean).map((r) => <li key={String(r)}>{r}</li>)}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Boton type="button" disabled={trabajando} onClick={guardar}>
          {volver ? 'Sí, volver a darlo' : 'Sí, dejar de darlo'}
        </Boton>
        <BotonSecundario type="button" onClick={alCerrar}>No</BotonSecundario>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------
// Anotar un alumno en el grupo
//
// Son dos cosas distintas y conviene no confundirlas: la FICHA del alumno
// (existe una vez en tu escuela) y la INSCRIPCIÓN (lo mete en este grupo, con
// su precio y su forma de pago). Alguien que ya cursa otro grupo tuyo no
// necesita ficha nueva; necesita otra inscripción.
//
// SE PIDE EL CORREO Y NADA MÁS (23/12/2026). Antes pedía también el nombre y cómo
// paga, y las dos cosas son del alumno: el nombre lo pone él al aceptar, y la forma de
// pago la elige viendo los precios. El nombre quedó, opcional, porque hasta que
// acepte el profe toma asistencia con lo que haya acá.
// ----------------------------------------------------------------------------
function FormularioAlumno({
  espacio,
  grupo,
  clases,
  yaInscriptos,
  alCerrar,
  alAnotar,
}: {
  espacio: Espacio;
  grupo: Grupo;
  clases: Clase[];
  yaInscriptos: string[];
  alCerrar: () => void;
  // Con el alumno nuevo, para ofrecer la invitación. En null cuando ya estaba
  // en la escuela: a ese, si todavía no entró, se la manda desde su nombre.
  alAnotar: (nuevo: Invitado | null) => void;
}) {
  const alumnos = useCarga(() => traerAlumnos(espacio.id), [espacio.id]);

  const [quien, setQuien] = useState<'nuevo' | 'existente'>('nuevo');
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [elegido, setElegido] = useState('');
  const formas = formasDelGrupo(grupo);
  const [diferir, setDiferir] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const disponibles: Alumno[] =
    alumnos.datos?.filter((a) => !yaInscriptos.includes(a.id)) ?? [];

  // EL CUPO, QUE AHORA SE MIRA
  //
  // Hasta hoy el número se guardaba al crear el grupo, se mostraba en el
  // listado y nadie lo leía nunca: podías anotar doce en un grupo de seis y
  // la app no decía nada. Avisa, no bloquea —vos sabrás si entra uno más, y
  // una sala no es una regla de negocio— pero te lo dice ANTES, que es
  // cuando sirve.
  const lleno = grupo.capacity !== null && yaInscriptos.length >= grupo.capacity;
  const [igual, setIgual] = useState(false);

  // ¿Este mes ya arrancó? Arrancó si ya hubo al menos una clase.
  const mes = hoyISO().slice(0, 7);
  const mesEmpezado = clases.some(
    (c) => c.status === 'scheduled' && c.date.slice(0, 7) === mes && c.date < hoyISO(),
  );
  // Con las dos formas no hay nada que preguntar: corre por clase, y si el alumno elige
  // la cuota, la base la arranca cuando corresponde. Pero un grupo que SÓLO cobra por
  // mes no tiene cómo cobrar los días que quedan, y eso lo decide el profe.
  const preguntarArranque = formas.length === 1 && formas[0] === 'per_period' && mesEmpezado;

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      let alumnoId = elegido;
      let invitado: Invitado | null = null;

      if (quien === 'nuevo') {
        const correo = email.trim();
        const conocido = await buscarPorCorreo(espacio.id, correo);
        if (conocido && yaInscriptos.includes(conocido.id)) {
          throw new Error('Ese correo ya está anotado en este grupo.');
        }
        // Si había dejado la escuela, anotarlo es decir que volvió.
        if (conocido?.status === 'inactive') await volverALaEscuela(conocido.id);

        alumnoId = conocido?.id ?? (await crearAlumno(espacio.id, {
          full_name: nombre.trim() || correo,
          email: correo,
        })).id;
        // Al que ya entró no hay que invitarlo: el grupo le aparece solo.
        if (!conocido?.user_id) invitado = { nombre: nombre.trim(), correo };
      }

      if (!alumnoId) throw new Error('Elegí un alumno.');

      await inscribir(espacio.id, {
        group_id: grupo.id,
        student_id: alumnoId,
        billing_mode: formas[0] ?? 'per_session',
        ...(preguntarArranque && diferir ? { start_date: `${mesSiguiente(mes)}-01` } : {}),
      });

      alAnotar(invitado);
    } catch (err) {
      setError((err as Error).message);
      setGuardando(false);
    }
  }

  const mesDicho = NOMBRE_MES[Number(mes.slice(5)) - 1];
  const elQueViene = NOMBRE_MES[Number(mesSiguiente(mes).slice(5)) - 1];
  const comoSeDice: Record<ModoCobro, (p: string) => string> = {
    per_session: (p) => `${p} cada clase.`,
    per_period: (p) => `${p} todos los meses.`,
    one_time: (p) => `${p} una sola vez, y vence hoy.`,
  };
  const enLaLista: Record<ModoCobro, (p: string) => string> = {
    per_session: (p) => `por clase (${p})`,
    per_period: (p) => `por mes (${p})`,
    one_time: (p) => `en un pago único (${p})`,
  };

  return (
    <form onSubmit={guardar} className="flex flex-col">
      <Bloque>
        <Opciones<'nuevo' | 'existente'>
          valor={quien}
          alElegir={setQuien}
          opciones={[
            { valor: 'nuevo', texto: 'Alumno nuevo' },
            { valor: 'existente', texto: 'Ya está en mi escuela' },
          ]}
        />

        {quien === 'nuevo' ? (
          <>
            <Campo etiqueta="Su correo" ayuda="Con este correo entra a ver sus clases y sus pagos.">
              <Texto
                type="email" required value={email} placeholder="juan@gmail.com"
                onChange={(e) => setEmail(e.target.value)}
              />
            </Campo>
            <Campo
              etiqueta="Nombre (opcional)"
              ayuda="Para reconocerlo hasta que acepte y ponga el suyo."
            >
              <Texto value={nombre} placeholder="Juan Pérez" onChange={(e) => setNombre(e.target.value)} />
            </Campo>
          </>
        ) : disponibles.length === 0 ? (
          <p className="text-sm text-tenue">
            {alumnos.datos ? 'Ya están todos los de tu escuela en este grupo.' : 'Buscando…'}
          </p>
        ) : (
          <Campo etiqueta="Quién">
            <Selector required value={elegido} onChange={(e) => setElegido(e.target.value)}>
              <option value="">Elegir…</option>
              {disponibles.map((a) => (
                <option key={a.id} value={a.id}>{a.full_name}</option>
              ))}
            </Selector>
          </Campo>
        )}
      </Bloque>

      <Bloque>
        {/* No se pregunta: se cuenta. Lo que el profe necesita saber es qué se le va a
            cobrar a esta persona mientras no conteste. */}
        {formas.length > 1 ? (
          <Nota>
            <p className="font-semibold">Cómo paga lo elige el alumno</p>
            <p className="mt-1">
              {formas.map((m) => enLaLista[m](plata(precioDelGrupo(grupo, m)))).join(' o ')
                .replace(/^./, (l) => l.toUpperCase())}.
              {' '}Hasta que elija, se le cobra por clase.
            </p>
          </Nota>
        ) : formas.length === 1 ? (
          <Nota>
            <p className="font-semibold">Cómo paga</p>
            <p className="mt-1">{comoSeDice[formas[0]](plata(precioDelGrupo(grupo, formas[0])))}</p>
          </Nota>
        ) : (
          <Aviso>
            Este grupo todavía no tiene precio, así que no se le va a cobrar nada. Ponelo
            primero, en "Editar".
          </Aviso>
        )}

        {/* Se suma con el mes ya empezado: cobrarle la cuota entera sería
            cobrarle clases que no va a recibir. */}
        {preguntarArranque && (
          <Elegir<'si' | 'no'>
            etiqueta={`${mesDicho[0].toUpperCase()}${mesDicho.slice(1)} ya empezó. ¿Cómo arranca?`}
            valor={diferir ? 'si' : 'no'}
            alElegir={(v) => setDiferir(v === 'si')}
            opciones={[
              {
                valor: 'si',
                titulo: `Paga desde ${elQueViene}`,
                detalle: `Lo que queda de ${mesDicho} no se le cobra.`,
              },
              {
                valor: 'no',
                titulo: `La cuota de ${mesDicho} completa`,
                detalle: `${plata(precioDelGrupo(grupo, 'per_period'))}, aunque ya hayan pasado clases.`,
              },
            ]}
          />
        )}

        {/* Avisa y no bloquea: el cupo es del profe, no una regla. */}
        {lleno && (
          <Nota>
            <p className="font-semibold">El grupo está completo: {yaInscriptos.length} de {grupo.capacity}.</p>
            <label className="mt-2 flex min-h-9 cursor-pointer items-center gap-3">
              <input
                type="checkbox" checked={igual} onChange={(e) => setIgual(e.target.checked)}
                className="h-5 w-5 shrink-0 accent-[var(--color-acento)]"
              />
              Entra uno más, anotalo igual.
            </label>
          </Nota>
        )}
      </Bloque>

      {error && <div className="mb-3"><Aviso>{error}</Aviso></div>}
      <Acciones
        texto="Anotar" haciendo="Anotando…" trabajando={guardando}
        deshabilitado={lleno && !igual} alCancelar={alCerrar}
      />
    </form>
  );
}

// ----------------------------------------------------------------------------
// Cargar una clase, o corregirla
//
// Un formulario para las dos cosas. Eran dos casi iguales y ya habían empezado a
// separarse: uno explicaba la duración y el otro no.
//
// Lo que vieron no se pide acá: se escribe cuando la clase terminó, y para eso
// está la pantalla de asistencia.
// ----------------------------------------------------------------------------
type DatosClase = {
  date: string;
  start_time: string | null;
  duration_min: number | null;
  title: string | null;
  venue: string | null;
  address: string | null;
};

function FormularioDeClase({
  grupo,
  clase,
  alCerrar,
  alGuardar,
}: {
  grupo: Grupo;
  clase?: Clase;            // sin esto, es una nueva
  alCerrar: () => void;
  alGuardar: (datos: DatosClase) => Promise<void>;
}) {
  // Una nueva arranca con la hora de siempre: casi siempre es un recupero.
  const primero = clase ? null : primerHorario(grupo);
  const [dia, setDia] = useState(clase?.date ?? hoyISO());
  const [hora, setHora] = useState((clase?.start_time ?? primero?.start_time)?.slice(0, 5) ?? '');
  const [duracion, setDuracion] = useState(
    (clase?.duration_min ?? primero?.duration_min)?.toString() ?? '',
  );
  const [titulo, setTitulo] = useState(clase?.title ?? '');
  const [enOtroLado, setEnOtroLado] = useState(Boolean(clase?.venue || clase?.address));
  const [estudio, setEstudio] = useState(clase?.venue ?? '');
  const [direccion, setDireccion] = useState(clase?.address ?? '');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      await alGuardar({
        date: dia,
        start_time: hora || null,
        duration_min: duracion ? Number(duracion) : null,
        title: titulo.trim() || null,
        venue: enOtroLado ? estudio.trim() || null : null,
        address: enOtroLado ? direccion.trim() || null : null,
      });
    } catch (err) {
      setError((err as Error).message);
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} className="flex flex-col gap-4">
      <Campo etiqueta="Día">
        <Texto type="date" required value={dia} onChange={(e) => setDia(e.target.value)} />
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Hora">
          <Texto type="time" required value={hora} onChange={(e) => setHora(e.target.value)} />
        </Campo>
        <Campo etiqueta="Duración (min)" ayuda={duracionEnPalabras(Number(duracion)) ?? undefined}>
          <Texto
            type="number" min="15" step="15" required value={duracion} placeholder="60"
            onChange={(e) => setDuracion(e.target.value)}
          />
        </Campo>
      </div>
      <Campo etiqueta="Título (opcional)" ayuda="Lo que vieron se anota después, al tomar asistencia.">
        <Texto value={titulo} placeholder="Recupero" onChange={(e) => setTitulo(e.target.value)} />
      </Campo>

      {/* Una clase online no tiene lugar que cambiar. */}
      {!grupo.online && (
        <>
          <Pregunta etiqueta="Dónde">
            <Opciones<'siempre' | 'otro'>
              valor={enOtroLado ? 'otro' : 'siempre'}
              alElegir={(v) => setEnOtroLado(v === 'otro')}
              opciones={[
                { valor: 'siempre', texto: grupo.venue ?? 'Donde siempre' },
                { valor: 'otro', texto: 'En otro lugar' },
              ]}
            />
          </Pregunta>
          {enOtroLado && (
            <>
              <Campo etiqueta="Nombre del lugar">
                <Texto required value={estudio} placeholder="Sala Norte" onChange={(e) => setEstudio(e.target.value)} />
              </Campo>
              <Campo etiqueta="Dirección (opcional)" ayuda="Con esto tus alumnos abren el mapa y llegan.">
                <Texto value={direccion} placeholder="Av. Corrientes 1234, CABA" onChange={(e) => setDireccion(e.target.value)} />
              </Campo>
            </>
          )}
        </>
      )}

      {error && <Aviso>{error}</Aviso>}
      <Acciones
        texto={clase ? 'Guardar' : 'Agregar clase'} haciendo="Guardando…"
        trabajando={guardando} alCancelar={alCerrar}
      />
    </form>
  );
}

// ----------------------------------------------------------------------------
// Una clase en la lista
//
// Muestra dónde es de verdad: lo propio si lo tiene, y si no lo del grupo.
// Se puede corregir —cambió la hora, se mudó la sala— y se puede cancelar.
//
// Cancelar no borra. La clase estaba anunciada, de ella cuelgan asistencias y
// cargos, y hacerla desaparecer del calendario de un alumno que la vio
// anunciada es peor que mostrarla tachada.
// ----------------------------------------------------------------------------
// ----------------------------------------------------------------------------
// EL LISTADO DE CLASES
//
// Antes era una sola lista con TODAS las clases del grupo, de la más nueva a
// la más vieja, sin cortes. Un grupo regular acumula cuatro por mes: a los
// seis meses son veinticuatro renglones iguales y no hay dónde poner el ojo.
//
// Y el orden estaba al revés de la pregunta. Lo que un profesor busca en esta
// pantalla es "cuándo es la próxima", no "cuándo fue la última". Con las
// pasadas arriba, lo que viene quedaba abajo del pliegue.
//
// Ahora son dos listas separadas:
//
//   PRÓXIMAS — de hoy en adelante, de la más cercana a la más lejana. Es la
//              vista por defecto y casi siempre son tres o cuatro renglones.
//   PASADAS  — para atrás, por mes, de a seis meses. El historial se consulta,
//              no se recorre: nadie necesita ver los doce juntos, y si los
//              necesita, el botón está.
//
// En las dos, el primer mes viene abierto y los demás se abren tocándolos.
// ----------------------------------------------------------------------------
function ListaDeClases({
  clases,
  grupo,
  alTomarAsistencia,
  alCambiar,
  children,
}: {
  clases: Clase[];
  grupo: Grupo;
  alTomarAsistencia: (clase: Clase) => void;
  alCambiar: (g?: Grupo) => void;
  children?: React.ReactNode;   // lo que se aclara debajo de las que vienen
}) {
  const [cuantosMeses, setCuantosMeses] = useState(6);
  const [abierta, setAbierta] = useState<Clase | null>(null);

  const hoy = hoyISO();
  // `clases` viene de la más nueva a la más vieja. Lo que viene se da vuelta:
  // la próxima tiene que ser la primera.
  const queVienen = clases.filter((c) => c.date >= hoy).slice().reverse();
  // La de hoy va aparte, arriba y con su botón: es la única que tiene algo para
  // hacer ahora.
  const deHoy = queVienen.filter((c) => c.date === hoy && c.status !== 'cancelled');
  const proximas = queVienen.filter((c) => !deHoy.includes(c));
  const dadas = clases.filter((c) => c.date < hoy);
  const mesesDados = porMes(dadas, (c) => c.date);

  const tramos = porMes(proximas, (c) => c.date);

  return (
    <>
      <Panel>
        {queVienen.length === 0 && <Vacio>No hay clases por venir.</Vacio>}
        {queVienen.length > 0 && (
          <Partes>
            {/* Tocando el renglón se edita o se cancela, como en las demás. */}
            {deHoy.map((c) => (
              <LaQueToca
                key={c.id}
                titulo="Tu clase de hoy"
                accion={
                  <Boton type="button" onClick={() => alTomarAsistencia(c)}>Tomar asistencia</Boton>
                }
              >
                <FilaClase clase={c} fuerte alTocar={() => setAbierta(c)} />
              </LaQueToca>
            ))}
            {tramos.map((tramo, i) => (
              <MesPlegable
                key={tramo.mes}
                mes={mesDeCorte(tramo.mes, hoy)}
                cuantas={tramo.items.length}
                abiertoAlPrincipio={i === 0}
              >
                {tramo.items.map((c) => (
                  <FilaClase key={c.id} clase={c} alTocar={() => setAbierta(c)} />
                ))}
              </MesPlegable>
            ))}
            {children}
          </Partes>
        )}
      </Panel>

      {/* LAS QUE YA PASARON, CERRADAS Y AL FINAL. Había dos botones —Próximas y Ya
          dadas— justo abajo de las solapas Alumnos y Clases: dos barras seguidas, con
          dos dibujos distintos, para elegir entre lo que se viene a mirar siempre y lo
          que se busca de vez en cuando. Es el mismo desplegable de "Lo que pagaste". */}
      {dadas.length > 0 && (
        <div className="mt-9">
          <Desplegable
            titulo="Clases dadas"
            resumen={dadas.length === 1
              ? `1 clase, el ${diaYMesCorto(dadas[0].date, hoy)}`
              : `${dadas.length} clases · la última, el ${diaYMesCorto(dadas[0].date, hoy)}`}
          >
            <div className="divide-y divide-linea">
              {mesesDados.slice(0, cuantosMeses).map((tramo, i) => (
                <MesPlegable
                  key={tramo.mes}
                  mes={mesDeCorte(tramo.mes, hoy)}
                  cuantas={tramo.items.length}
                  abiertoAlPrincipio={i === 0}
                >
                  {tramo.items.map((c) => (
                    <FilaClase key={c.id} clase={c} pasada alTocar={() => setAbierta(c)} />
                  ))}
                </MesPlegable>
              ))}
            </div>
            {mesesDados.length > cuantosMeses && (
              <div className="flex justify-center border-t border-linea p-4">
                <BotonSecundario type="button" onClick={() => setCuantosMeses((n) => n + 6)}>
                  Ver meses anteriores
                </BotonSecundario>
              </div>
            )}
          </Desplegable>
        </div>
      )}

      {abierta && (
        <HojaDeClase
          clase={abierta}
          grupo={grupo}
          alCerrar={() => setAbierta(null)}
          alTomarAsistencia={() => alTomarAsistencia(abierta)}
          esLaUnica={clases.length === 1}
          alCambiar={(g) => { setAbierta(null); alCambiar(g); }}
        />
      )}
    </>
  );
}

// Un renglón y nada más: cada clase traía adentro sus dos botones, y ocho clases
// eran dieciséis. Se toca y se abre, como los alumnos.
//
// Sin nombre propio —casi nunca lo tienen— manda la hora. Decía "Clase", ocho
// veces seguidas.
function FilaClase({
  clase,
  pasada = false,
  fuerte = false,
  alTocar,
}: {
  clase: Clase;
  pasada?: boolean;
  fuerte?: boolean;          // la de hoy, en negrita
  alTocar: () => void;
}) {
  const cancelada = clase.status === 'cancelled';
  const hora = clase.start_time ? clase.start_time.slice(0, 5) : null;
  return (
    <Fila
      principal={<ChipFecha iso={clase.date} apagado={cancelada || pasada} />}
      titulo={
        <span className={cancelada ? 'line-through opacity-60' : 'plata' + (fuerte ? ' font-bold' : '')}>
          {clase.title ?? hora ?? 'Clase'}
        </span>
      }
      // En la que pasó, lo que se vio. En la que viene, el lugar sólo si no es el de
      // siempre: ese ya está en la ficha, y repetido en cada renglón no se leía.
      // Lo que se vio, en un renglón: entero se lee al tocarla.
      detalle={pasada
        ? clase.recap && <span className="block truncate">{clase.recap}</span>
        : clase.venue ?? clase.address}
      valor={clase.title ? hora ?? undefined : undefined}
      bajoValor={cancelada ? 'cancelada' : undefined}
      alTocar={alTocar}
    />
  );
}

function HojaDeClase({
  clase,
  grupo,
  esLaUnica,
  alCerrar,
  alTomarAsistencia,
  alCambiar,
}: {
  clase: Clase;
  grupo: Grupo;
  esLaUnica: boolean;
  alCerrar: () => void;
  alTomarAsistencia: () => void;
  // Con el grupo, si también cambió: un taller de un día sigue a su clase.
  alCambiar: (g?: Grupo) => void;
}) {
  const [editando, setEditando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  const cancelada = clase.status === 'cancelled';
  const lugar = lugarDe(clase, grupo);
  const hoy = hoyISO();
  const esHoy = clase.date === hoy;
  const pasada = clase.date < hoy;
  // La ventana para completar una asistencia atrasada: una semana.
  const puedeAsistencia = clase.date <= hoy && clase.date >= sumarDias(hoy, -7);

  const [, m, d] = clase.date.split('-').map(Number);
  const dia = diaSemana(clase.date);
  const cuandoEs = `${dia[0].toUpperCase()}${dia.slice(1)} ${d} de ${NOMBRE_MES[m - 1]}`;

  async function cambiarEstado() {
    setTrabajando(true);
    setError(null);
    try {
      await cambiarEstadoClase(clase.id, cancelada ? 'scheduled' : 'cancelled');
      alCambiar();
    } catch (e) {
      setError((e as Error).message);
      setTrabajando(false);
    }
  }

  if (editando) {
    return (
      <Hoja titulo="Editar la clase" alCerrar={alCerrar}>
        <FormularioDeClase
          grupo={grupo}
          clase={clase}
          alCerrar={() => setEditando(false)}
          alGuardar={async (datos) => {
            await editarClase(clase.id, datos);
            const seMovio = esLaUnica && esDeUnSoloDia(grupo) && datos.date !== grupo.start_date;
            alCambiar(seMovio ? await moverDeDia(grupo.id, datos.date) : undefined);
          }}
        />
      </Hoja>
    );
  }

  return (
    <Hoja titulo={cuandoEs} alCerrar={alCerrar}>
      <div>
        <p className="text-xl font-bold leading-tight tracking-[-0.025em] text-tinta">
          {clase.title ?? grupo.name}
        </p>
        <p className="plata mt-1 leading-snug text-tenue">
          {[
            clase.start_time?.slice(0, 5),
            duracionEnPalabras(clase.duration_min),
            lugar.venue,
            cancelada && 'cancelada',
          ].filter(Boolean).join(' · ')}
        </p>
        {lugar.address && (
          <a
            href={linkMapa(lugar.address)} target="_blank" rel="noreferrer"
            className={claseEnlace + ' mt-3'}
          >
            {lugar.address} · ver en el mapa
          </a>
        )}

        {clase.recap && (
          <div className="mt-5 rounded-2xl bg-fondo p-4">
            <p className="text-sm font-semibold text-tinta">Lo que vimos</p>
            <p className="mt-1 whitespace-pre-line leading-relaxed text-tinta">{clase.recap}</p>
          </div>
        )}

        {error && <div className="mt-4"><Aviso>{error}</Aviso></div>}

        {/* --------------------------------------------------------- los botones

            Cada clase ofrece SOLO lo que tiene sentido en su momento. Antes las
            tres opciones aparecían siempre, incluso para una clase de hace tres
            meses, y eso no era generosidad: era pedirle al profesor que
            descarte dos de cada tres botones cada vez que mira la lista.

              Clase que viene  → editar y cancelar. Todavía se puede cambiar.
              Clase de hoy     → además, tomar asistencia.
              Clase pasada     → asistencia mientras sea reciente, y nada más.

            Lo que NO se puede hacer con una clase pasada es editarla o
            cancelarla. Cancelar una clase que ya se dio no es un cambio de
            planes: es reescribir lo que pasó, con cargos y asistencias
            colgando de eso. Lo que sí se puede corregir siempre es el recap,
            que se escribe después por definición y vive en la pantalla de
            asistencia.

            La asistencia de una clase pasada se permite por una ventana de una
            semana. El profesor la toma parado en la sala, pero si ese día se le
            pasó, bloquearlo al día siguiente pierde el registro para siempre.
            Pasada la semana se cierra: a esa altura ya nadie se acuerda quién
            vino, y una asistencia inventada es peor que una vacía. */}
        <div className="mt-6 grid gap-2">
          {!cancelada && puedeAsistencia && (
            <Boton type="button" onClick={alTomarAsistencia}>
              {esHoy ? 'Tomar asistencia' : 'Completar asistencia'}
            </Boton>
          )}
          {!pasada && (
            <>
              <BotonSecundario type="button" onClick={() => setEditando(true)}>
                Editar
              </BotonSecundario>
              <BotonSecundario type="button" onClick={cambiarEstado} disabled={trabajando}>
                {cancelada ? 'Reactivar' : 'Cancelar clase'}
              </BotonSecundario>
              {grupo.price_per_session !== null && (
                <p className="text-sm leading-snug text-tenue">
                  {cancelada
                    ? 'A los que pagan por clase no se les cobra. Si la reactivás, sí.'
                    : 'Si la cancelás, a los que pagan por clase no se les cobra. Si ya la pagaron, les queda a favor.'}
                </p>
              )}
            </>
          )}
          {pasada && !puedeAsistencia && !cancelada && (
            <p className="text-sm text-tenue">
              Pasó hace más de una semana: la asistencia ya no se puede cambiar.
            </p>
          )}
        </div>
      </div>
    </Hoja>
  );
}

// ----------------------------------------------------------------------------
// AGREGAR VARIAS FECHAS DE UNA
//
// Para los grupos que NO tienen día fijo: una formación de fechas sueltas, una
// particular que se acuerda clase a clase. Ahí cargar ocho clases de a una es
// el trabajo que esta app vino a sacar.
//
// Se arma una lista a dedo en vez de generar N semanas seguidas. Es la
// diferencia entre esto y lo que había antes: "dos miércoles al mes" o "un
// jueves y un viernes" no son una serie, son fechas elegidas. Una serie
// semanal ya la hace sola el día fijo.
// ----------------------------------------------------------------------------
function FormularioFechas({
  espacio,
  grupo,
  yaCargadas,
  alCerrar,
  alCrear,
}: {
  espacio: Espacio;
  grupo: Grupo;
  yaCargadas: string[];
  alCerrar: () => void;
  alCrear: () => void;
}) {
  const [fechas, setFechas] = useState<string[]>([]);
  const [dia, setDia] = useState('');
  // Precargado con el primer encuentro del horario, si tiene. Con dos días
  // distintos hay que elegir uno, y el profesor lo corrige acá mismo.
  const primero = primerHorario(grupo);
  const [hora, setHora] = useState(primero?.start_time?.slice(0, 5) ?? '');
  const [duracion, setDuracion] = useState(primero?.duration_min?.toString() ?? '');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const todas = dia && !fechas.includes(dia) ? [...fechas, dia].sort() : fechas;

  function agregar() {
    if (!dia) return;
    if (yaCargadas.includes(dia)) {
      setError('Este grupo ya tiene clase ese día.');
      return;
    }
    if (fechas.includes(dia)) return;
    setError(null);
    setFechas((f) => [...f, dia].sort());
    setDia('');
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    // La que quedó escrita sin agregar también cuenta.
    if (dia && yaCargadas.includes(dia)) {
      setError('Este grupo ya tiene clase ese día.');
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      await crearClases(
        espacio.id,
        todas.map((f) => ({
          group_id: grupo.id,
          date: f,
          start_time: hora || null,
          duration_min: duracion ? Number(duracion) : null,
          title: null,
        })),
      );
      alCrear();
    } catch (err) {
      setError((err as Error).message);
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} className="flex flex-col gap-4">
      <p className="text-sm text-tenue">
        Todas con el mismo horario. Si alguna va a otra hora, cargala aparte o corregila
        después.
      </p>

      <div className="grid grid-cols-2 gap-3">
        <Campo etiqueta="Hora">
          <Texto type="time" required value={hora} onChange={(e) => setHora(e.target.value)} />
        </Campo>
        <Campo etiqueta="Duración (min)" ayuda={duracionEnPalabras(Number(duracion)) ?? undefined}>
          <Texto
            type="number" min="15" step="15" required value={duracion} placeholder="60"
            onChange={(e) => setDuracion(e.target.value)}
          />
        </Campo>
      </div>

      {/* El input de fecha y el botón, juntos: agregar una fecha a la lista no
          es guardar nada todavía. */}
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Campo etiqueta="Fecha">
            <Texto
              type="date" value={dia}
              onChange={(e) => setDia(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); agregar(); } }}
            />
          </Campo>
        </div>
        <BotonSecundario type="button" onClick={agregar} disabled={!dia}>
          Agregar
        </BotonSecundario>
      </div>

      {fechas.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {fechas.map((f) => (
            <Agregado key={f} alSacar={() => setFechas((xs) => xs.filter((x) => x !== f))}>
              {diaYMesCorto(f, hoyISO())}
            </Agregado>
          ))}
        </div>
      )}

      {error && <Aviso>{error}</Aviso>}

      <Acciones
        texto={todas.length === 0 ? 'Crear clases' : `Crear ${todas.length} ${todas.length === 1 ? 'clase' : 'clases'}`}
        haciendo="Creando…" trabajando={guardando}
        deshabilitado={todas.length === 0} alCancelar={alCerrar}
      />
    </form>
  );
}

// ----------------------------------------------------------------------------
// Un alumno inscripto en el grupo
//
// Dos maneras de sacarlo, y no son intercambiables:
//
//   Dar de baja  — cursó y se fue. Deja de aparecer para tomar asistencia,
//                  pero su historia y lo que deba quedan enteros.
//   Quitar       — fue un error de carga. Solo si no tiene ningún cargo
//                  colgando; de eso se encarga la propia función.
// LA FICHA DEL GRUPO
//
// No es la tarjeta de la lista. Era casi la misma —la hojita con el día, el título, la
// barra— y como lo primero que se veía era lo que se acababa de tocar, no parecía que
// se hubiera entrado a ningún lado. Después fue una lista de renglones sin nada, y
// parecía de otra app.
//
// Va en su propia pestaña, "Info", con lo que la lista no puede decir: cuánto dura,
// la dirección y los precios.
// ----------------------------------------------------------------------------
function FichaDelGrupo({
  grupo,
  anotados,
  suClase,
}: {
  grupo: Grupo;
  anotados: number | null;   // null mientras no se sabe
  suClase?: Clase;
}) {
  const hoy = hoyISO();
  const deUnDia = esDeUnSoloDia(grupo);
  const encuentros = cuandoEntero(grupo, hoy, deUnDia ? suClase : undefined);
  const periodo = grupo.format === 'cycle' && !deUnDia && !grupo.ended_on ? periodoDe(grupo, hoy) : null;
  const direccion = grupo.online ? null : grupo.address;
  const precios = [
    { monto: grupo.price_per_session, como: 'por clase' },
    { monto: grupo.price_per_period, como: 'por mes' },
    { monto: grupo.price_one_time, como: deUnDia ? 'el taller' : 'pago único' },
  ].filter((p) => p.monto !== null);

  return (
    <div>
      <div className="grid gap-5 sm:grid-cols-2">
        <DatoConIcono icono={<path d="M12 7.5V12l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />}>
          {encuentros.map((e) => (
            <span key={e.dia} className="mt-2 block first:mt-0">
              <span className="plata block font-bold leading-snug tracking-[-0.01em] text-tinta">{e.dia}</span>
              {e.dura && <span className="block text-sm leading-snug text-tenue">{e.dura}</span>}
            </span>
          ))}
          {periodo && <span className="plata mt-1 block text-sm leading-snug text-tenue">{periodo[0].toUpperCase() + periodo.slice(1)}</span>}
        </DatoConIcono>

        <DatoConIcono
          icono={grupo.online
            ? <path d="M15 10.5 20 7v10l-5-3.5M5 6.5h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z" />
            : <><path d="M12 21s7-6.1 7-11.5a7 7 0 1 0-14 0C5 14.9 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></>}
        >
          <span className="block font-bold leading-snug tracking-[-0.01em] text-tinta">
            {grupo.online ? 'Online' : grupo.venue ?? grupo.address ?? 'Sin lugar'}
          </span>
          {direccion && grupo.venue && (
            <a
              href={linkMapa(direccion)} target="_blank" rel="noreferrer"
              className="block text-sm leading-snug text-tenue underline decoration-linea underline-offset-2 transition-colors hover:text-acento"
            >
              {direccion}
            </a>
          )}
        </DatoConIcono>
      </div>

      {precios.length > 0 ? (
        // Sin fondo: pintados de celeste se llevaban toda la tarjeta, y son un dato más.
        <div
          className={'mt-5 grid divide-x divide-linea border-y border-linea py-4 '
            + (precios.length > 1 ? 'grid-cols-2' : '')}
        >
          {precios.map((p) => (
            <div key={p.como} className="pl-5 first:pl-0">
              <p className="plata text-xl font-bold leading-tight tracking-[-0.025em] text-tinta">
                {plata(p.monto)}
              </p>
              <p className="text-sm leading-snug text-tenue">{p.como}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-5 rounded-xl bg-acento-suave px-4 py-3.5 text-sm leading-snug text-tinta">
          Todavía no tiene precio, así que no se le cobra a nadie. Ponelo en "Editar".
        </p>
      )}

      {/* En una particular el cupo es la gente que hay: decirlo no agrega nada. */}
      {grupo.capacity !== null && grupo.format !== 'private' && anotados !== null && (
        <div className="mt-4">
          <Avance
            va={`${anotados} de ${grupo.capacity} lugares ocupados`}
            listo={anotados >= grupo.capacity ? 'Completo' : null}
            parte={anotados / grupo.capacity}
          />
        </div>
      )}
    </div>
  );
}

function DatoConIcono({ icono, children }: { icono: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3.5">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-acento-suave text-acento">
        <svg
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"
          strokeLinecap="round" strokeLinejoin="round" className="h-5.5 w-5.5"
        >
          {icono}
        </svg>
      </span>
      <div className="min-w-0 flex-1 self-center">{children}</div>
    </div>
  );
}

// ----------------------------------------------------------------------------
// Un renglón que se toca y dice qué va a pasar. Es para las acciones que se
// confunden entre ellas, donde el nombre solo no alcanza.
function Accion({
  titulo,
  detalle,
  ...props
}: { titulo: string; detalle: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className="block w-full px-4 py-3 text-left transition-colors hover:bg-acento-suave/40 active:bg-acento-suave disabled:pointer-events-none disabled:opacity-45"
    >
      <span className="block font-medium leading-snug text-tinta">{titulo}</span>
      <span className="mt-0.5 block text-sm leading-snug text-tenue">{detalle}</span>
    </button>
  );
}

function FilaAlumno({
  grupo,
  persona,
  arrancaLaCuota,
  alCambiar,
}: {
  grupo: Grupo;
  persona: AlumnoDelGrupo;
  arrancaLaCuota: string | null;   // 'YYYY-MM', o vacío si es este mes
  alCambiar: () => void;
}) {
  // Una persona puede tener varios arreglos encadenados. "inscripcion" es el
  // que manda hoy: es el que fija el precio que se muestra. Los otros entran en juego al dar de baja o quitar,
  // que tienen que llevarse todos.
  const inscripcion = persona.vigente;
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [editandoFicha, setEditandoFicha] = useState(false);
  const [poniendoComoPaga, setPoniendoComoPaga] = useState(false);
  const [mePago, setMePago] = useState(false);
  const [pausando, setPausando] = useState(false);
  // La hoja del alumno. Las acciones viven adentro: en la fila eran cuatro
  // botones por persona, y seis personas hacían veinticuatro botones iguales.
  const [abierto, setAbierto] = useState(false);
  // La baja de la escuela entera tiene su propia confirmación. No comparte la
  // de "quitar" porque no son lo mismo ni de lejos: una borra un error de
  // carga, la otra dice que esa persona dejó de venir.
  const [confirmandoEscuela, setConfirmandoEscuela] = useState(false);

  const activa = persona.activo;
  // En un grupo que ya no se da no se invita, no se anota ni se elige cómo se paga.
  const cerrado = grupo.status === 'ended';
  const enLaEscuela = persona.alumno.status !== 'inactive';
  const enPausa = persona.alumno.paused_at;

  async function hacer(accion: () => Promise<void>) {
    setTrabajando(true);
    setError(null);
    try {
      await accion();
      setAbierto(false);
      setConfirmando(false);
      setConfirmandoEscuela(false);
      setPoniendoComoPaga(false);
      setTrabajando(false);
      alCambiar();
    } catch (e) {
      setError((e as Error).message);
      setTrabajando(false);
      setConfirmando(false);
      setConfirmandoEscuela(false);
    }
  }

  const nombre = persona.alumno.full_name;
  const anonimo = sinNombre(persona.alumno);

  // La línea de abajo del nombre. Dice, en este orden de urgencia: si ya no
  // cursa, si no va a poder entrar a la app, y si su forma de pago cambia el
  // mes que viene. Ya NO repite la forma de pago actual: esa está dos
  // centímetros a la derecha, debajo del precio.
  //
  // CADA UNA ENTRA EN UN RENGLÓN: si no, unas filas quedaban más altas que otras. Lo que
  // falta explicar está adentro, al tocar al alumno.
  const detalles = [
    !enLaEscuela && 'dejó la escuela',
    activa && enPausa && `desde el ${diaYMesCorto(diaLocal(enPausa), hoyISO())}`,
    enLaEscuela && !activa && (inscripcion.end_date ? `hasta el ${diaYMesCorto(inscripcion.end_date, hoyISO())}` : 'ya no cursa'),
    activa && !persona.alumno.email && 'sin correo',
    activa && persona.alumno.email && !persona.alumno.user_id && !persona.alumno.invite_rejected_at &&
      'invitación pendiente',
    // Ya entró y lo sumaron a este grupo, pero no contestó. Se le cobra por clase.
    activa && persona.alumno.user_id && !inscripcion.billing_chosen_at
      && formasDelGrupo(grupo).length > 1 && 'no eligió cómo paga',
    // El segundo arreglo, dicho como lo que es: un cambio anunciado, no otro
    // alumno. Es lo que antes aparecía como una fila duplicada.
    activa && persona.futuro && persona.futuro.start_date &&
      `${nombreCobro[persona.futuro.billing_mode]} desde ${mesCorto(persona.futuro.start_date)}`,
  ].filter(Boolean) as string[];

  return (
    <>
      {/* LA FILA NO TRAE BOTONES.

          Antes cada alumno arrastraba cuatro: corregir la ficha, cobrar algo
          aparte, dar de baja y quitar. Con seis alumnos eso son veinticuatro
          botones en la pantalla, todos del mismo color y del mismo tamaño, y
          ninguno es lo que vas a hacer. La lista dejaba de ser una lista de
          personas para ser una grilla de acciones.

          Ahora la fila dice lo que tiene que decir —quién, cuánto, cómo paga,
          y si hay algo raro— y las acciones viven adentro, a un toque. Es lo
          que hace cualquier lista de contactos: ves la lista, tocás a uno,
          hacés lo que ibas a hacer. */}
      <Fila
        avatar={nombre}
        foto={persona.alumno.avatar_url}
        titulo={nombre}
        detalle={detalles.length > 0 ? detalles.join(' · ') : null}
        valor={plata(precioDe(grupo, inscripcion))}
        bajoValor={nombreCobro[inscripcion.billing_mode]}
        alTocar={() => { setAbierto(true); setConfirmando(false); setPoniendoComoPaga(false); }}
      />

      {abierto && (
        <Hoja titulo={nombre} alCerrar={() => setAbierto(false)}>
          <div className="flex flex-col gap-4">
            {/* Lo que la fila no entra a decir, acá entra entero. */}
            <div className="flex items-center gap-4">
              <Avatar nombre={nombre} foto={persona.alumno.avatar_url} tam="medio" />
              <div className="min-w-0">
                <p className="plata text-2xl font-bold leading-tight tracking-[-0.03em] text-tinta">
                  {plata(precioDe(grupo, inscripcion))}{' '}
                  <span className="text-[0.9375rem] font-normal tracking-normal text-tenue">
                    {nombreCobro[inscripcion.billing_mode]}
                  </span>
                </p>
                <p className="mt-0.5 break-words text-sm leading-snug text-tenue">
                  {!activa ? 'Ya no cursa este grupo'
                    : enPausa ? `En pausa desde el ${diaYMes(diaLocal(enPausa), hoyISO())}`
                    : anonimo ? 'Va a poner su nombre cuando acepte'
                    : persona.alumno.email ?? 'Sin correo: no puede entrar a la app'}
                </p>
              </div>
            </div>

            {activa && persona.alumno.invite_rejected_at && !persona.alumno.user_id && (
              <Aviso>
                Alguien entró con {persona.alumno.email} y dijo que no es esta
                persona. Revisá el correo en "Corregir la ficha".
              </Aviso>
            )}

            {error && <Aviso>{error}</Aviso>}

            {poniendoComoPaga ? (
              <PonerComoPaga
                grupo={grupo}
                actual={(persona.futuro ?? inscripcion).billing_mode}
                arrancaLaCuota={arrancaLaCuota}
                trabajando={trabajando}
                alGuardar={(m) => hacer(() => ponerFormaDePago(grupo.id, persona.alumno.id, m))}
                alCancelar={() => setPoniendoComoPaga(false)}
              />
            ) : confirmandoEscuela ? (
              <div>
                <p className="mb-3 text-sm text-tenue">
                  Sale de <span className="text-tinta">todos</span> los grupos de la
                  escuela, no sólo de este, y no se le cobra nada más. Lo que debe, lo sigue
                  debiendo.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Boton
                    type="button" disabled={trabajando}
                    onClick={() => hacer(async () => { await dejarLaEscuela(persona.alumno.id); })}
                  >
                    Sí, dejó la escuela
                  </Boton>
                  <BotonSecundario type="button" onClick={() => setConfirmandoEscuela(false)}>
                    No
                  </BotonSecundario>
                </div>
              </div>
            ) : confirmando ? (
              <div>
                <p className="mb-3 text-sm text-tenue">
                  Se borra del grupo, como si nunca hubiera estado. Si vino a alguna clase,
                  mejor dalo de baja.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Boton
                    type="button" disabled={trabajando}
                    onClick={() => hacer(() => quitarInscripcion(persona.tramos))}
                  >
                    Sí, quitar
                  </Boton>
                  <BotonSecundario type="button" onClick={() => setConfirmando(false)}>
                    No
                  </BotonSecundario>
                </div>
              </div>
            ) : (
              /* Dos clases de cosas. Arriba lo de todos los días, en botones.
                 Abajo las tres formas de que alguien se vaya, en renglones con su
                 explicación: "Dar de baja", "Quitar" y "Dejó la escuela" eran
                 tres botones iguales y sin leer la documentación no había forma
                 de saber cuál tocar. */
              <div className="flex flex-col gap-2">
                {/* La invitación, mientras no la haya aceptado. Si dijo "no soy
                    yo" no se ofrece: el correo está mal, y volver a mandarla
                    es invitar otra vez a la persona equivocada. */}
                {activa && !cerrado && persona.alumno.email && !persona.alumno.user_id
                  && !persona.alumno.invite_rejected_at && (
                  <div className="mb-2">
                    <Invitacion
                      invitado={{ nombre: anonimo ? '' : nombre, correo: persona.alumno.email }}
                      grupo={grupo.name}
                    />
                  </div>
                )}
                {/* También con el que ya no cursa: irse no borra lo que debía. */}
                <div>
                  <BotonSecundario
                    type="button" className="w-full"
                    onClick={() => { setAbierto(false); setMePago(true); }}
                  >
                    Me pagó
                  </BotonSecundario>
                  {/* La misma que en Cobros: el que usa la app avisa el pago él. */}
                  <p className="mt-2 text-center text-sm leading-snug text-tenue">
                    Para efectivo, o si no usa la app.
                  </p>
                </div>
                {/* Arriba y no con las bajas: el que está en pausa está esperando esto. */}
                {enPausa && enLaEscuela && (
                  <BotonSecundario
                    type="button" className="mt-2 w-full"
                    onClick={() => { setAbierto(false); setPausando(true); }}
                  >
                    Reanudar
                  </BotonSecundario>
                )}
                {/* Las dos sólo mientras nadie la reclamó, y en renglones con su
                    explicación: eran dos botones más, iguales a "Me pagó", para algo
                    que se hace una vez o ninguna.

                    Una vez que el alumno entró, el nombre y la foto son suyos
                    (migración 0023) y cómo paga lo elige él (0050). La base rechaza
                    los dos cambios igual: esconderlos es para no ofrecer algo que no
                    se puede hacer. */}
                {!persona.alumno.user_id && (
                  <div className="mt-2 divide-y divide-linea overflow-hidden rounded-2xl border border-linea">
                    {activa && !cerrado && formasDelGrupo(grupo).length > 1 && (
                      <Accion
                        titulo="Cambiar cómo paga"
                        detalle="Sólo si no usa la app."
                        onClick={() => { setError(null); setPoniendoComoPaga(true); }}
                      />
                    )}
                    <Accion
                      titulo="Corregir la ficha"
                      detalle="Su nombre, o el correo si quedó mal escrito."
                      onClick={() => setEditandoFicha(true)}
                    />
                  </div>
                )}
                {/* ACÁ NO SE CREA NINGUNA DEUDA A MANO: anotar un pago sí, un cobro no. Había un "Cobrar algo aparte", para
                    materiales o un recupero, y se sacó el 22/12/2026: el alumno paga
                    su clase, su cuota o su taller, y eso lo genera asegurar_cargos()
                    sola. Un cobro escrito a mano es una deuda que nadie puede
                    explicar, y además podía pisar la cuota del mes. */}
                <div className="mt-4">
                  <p className="mb-2 text-sm font-semibold text-tinta">
                    {activa ? 'Si deja de venir' : cerrado ? 'Si fue un error' : 'Si vuelve, o fue un error'}
                  </p>
                  <div className="divide-y divide-linea overflow-hidden rounded-2xl border border-linea">
                    {activa && enLaEscuela && !enPausa && (
                      <Accion
                        titulo="Pausar"
                        detalle="Por un tiempo, o hasta que se ponga al día. Conserva su lugar."
                        onClick={() => { setAbierto(false); setPausando(true); }}
                      />
                    )}
                    {activa ? (
                      <Accion
                        titulo="Dar de baja" disabled={trabajando}
                        detalle="Deja este grupo. Lo que debe, lo sigue debiendo."
                        onClick={() => hacer(() => darDeBaja(persona.tramos, hoyISO()))}
                      />
                    ) : !cerrado && (
                      <Accion
                        titulo="Volver a anotar" disabled={trabajando}
                        detalle="Vuelve a este grupo, con la misma forma de pago."
                        onClick={() => hacer(() => volverAAnotar(persona.tramos))}
                      />
                    )}
                    <Accion
                      titulo="Quitar del grupo"
                      detalle="Sólo si lo anotaste por error: lo borra del grupo."
                      onClick={() => setConfirmando(true)}
                    />
                    {/* SE FUE DE LA ESCUELA, NO DE ESTE GRUPO. Última porque se
                        lleva puestas todas, incluidas las de los otros grupos. */}
                    {enLaEscuela ? (
                      <Accion
                        titulo="Dejó la escuela"
                        detalle="Sale de todos los grupos, no sólo de este."
                        onClick={() => setConfirmandoEscuela(true)}
                      />
                    ) : (
                      <Accion
                        titulo="Volvió a la escuela" disabled={trabajando}
                        detalle="Lo podés volver a anotar en tus grupos."
                        onClick={() => hacer(() => volverALaEscuela(persona.alumno.id))}
                      />
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </Hoja>
      )}

      {/* La hoja que abre el botón de arriba. Va afuera de la hoja del
          alumno y no adentro: una hoja dentro de otra deja dos capas oscuras
          encima de la pantalla y un "cerrar" que no se sabe qué cierra. */}
      {mePago && (
        <Hoja titulo={`Me pagó ${nombre}`} alCerrar={() => setMePago(false)}>
          <MePago alumnoId={persona.alumno.id} alCerrar={() => setMePago(false)} />
        </Hoja>
      )}

      {pausando && (
        <Hoja
          titulo={`${enPausa ? 'Reanudar' : 'Pausar'} a ${nombre}`}
          alCerrar={() => setPausando(false)}
        >
          <Pausa
            alumno={persona.alumno}
            alTerminar={() => { setPausando(false); alCambiar(); }}
            alCancelar={() => setPausando(false)}
          />
        </Hoja>
      )}

      {editandoFicha && (
        <Hoja titulo="Corregir la ficha" alCerrar={() => setEditandoFicha(false)}>
          <FormularioFicha
            alumnoId={persona.alumno.id}
            alCerrar={() => setEditandoFicha(false)}
            alGuardar={() => { setEditandoFicha(false); setAbierto(false); alCambiar(); }}
          />
        </Hoja>
      )}
    </>
  );
}

// ----------------------------------------------------------------------------
// Cómo paga uno que todavía no entró a la app.
//
// Se dice que después elige él: si no, el día que el alumno acepta y se pasa a otra
// forma, el profe cree que la app le cambió lo que había puesto.
// ----------------------------------------------------------------------------
function PonerComoPaga({
  grupo,
  actual,
  arrancaLaCuota,
  trabajando,
  alGuardar,
  alCancelar,
}: {
  grupo: Grupo;
  actual: ModoCobro;
  arrancaLaCuota: string | null;
  trabajando: boolean;
  alGuardar: (modo: ModoCobro) => void;
  alCancelar: () => void;
}) {
  const [modo, setModo] = useState<ModoCobro>(actual);
  const precio = (m: ModoCobro) => plata(precioDelGrupo(grupo, m));
  const desde = arrancaLaCuota && actual !== 'per_period'
    ? ` Desde ${mesEnPalabras(arrancaLaCuota)}; hasta ahí, por clase.`
    : '';
  const como: Record<ModoCobro, { titulo: string; detalle: string }> = {
    per_session: { titulo: 'Por clase', detalle: `${precio('per_session')} cada clase.` },
    per_period: { titulo: 'Por mes', detalle: `${precio('per_period')} todos los meses.${desde}` },
    one_time: {
      titulo: 'Pago único',
      detalle: `${precio('one_time')} una sola vez. Reemplaza las clases sueltas.`,
    },
  };

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); alGuardar(modo); }}
      className="flex flex-col gap-4"
    >
      <Elegir<ModoCobro>
        etiqueta="Cómo paga" valor={modo} alElegir={setModo}
        opciones={formasDelGrupo(grupo).map((m) => ({ valor: m, ...como[m] }))}
      />
      <p className="text-sm leading-snug text-tenue">
        Es para quien no usa la app. Si algún día acepta la invitación, elige el alumno.
      </p>
      <Acciones
        texto="Guardar" haciendo="Guardando…" trabajando={trabajando}
        deshabilitado={modo === actual} alCancelar={alCancelar}
      />
    </form>
  );
}

function FormularioFicha({
  alumnoId,
  alCerrar,
  alGuardar,
}: {
  alumnoId: string;
  alCerrar: () => void;
  alGuardar: () => void;
}) {
  const ficha = useCarga(() => traerFicha(alumnoId), [alumnoId]);

  const [nombre, setNombre] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  // Los campos se llenan cuando llega la ficha. nombre en null significa
  // "todavía no llegó": así no se pisa lo que el profe ya empezó a escribir.
  useEffect(() => {
    if (!ficha.datos || nombre !== null) return;
    setNombre(sinNombre(ficha.datos) ? '' : ficha.datos.full_name);
    setEmail(ficha.datos.email ?? '');
  }, [ficha.datos, nombre]);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    const correoNuevo = email.trim() || null;
    const cambioElCorreo = correoNuevo !== (ficha.datos?.email ?? null);

    const datos: DatosFicha = {
      full_name: (nombre ?? '').trim() || (correoNuevo ?? ''),
      email: correoNuevo,
      // Corregir el correo reabre la invitación. Cambiar solo el nombre, no.
      ...(cambioElCorreo ? { invite_rejected_at: null } : {}),
    };
    try {
      await editarFicha(alumnoId, datos);
      alGuardar();
    } catch (err) {
      setError((err as Error).message);
      setGuardando(false);
    }
  }

  if (ficha.error) return <Aviso>{ficha.error}</Aviso>;
  if (nombre === null) return <Cargando>Buscando…</Cargando>;

  const yaEntro = ficha.datos?.user_id != null;

  return (
    <form onSubmit={guardar} className="flex flex-col gap-4">
      <Campo etiqueta="Nombre (opcional)" ayuda="Sirve hasta que acepte y ponga el suyo.">
        <Texto value={nombre} onChange={(e) => setNombre(e.target.value)} />
      </Campo>
      <Campo
        etiqueta="Correo"
        ayuda={yaEntro
          ? 'Ya entró a la app: cambiarlo acá no le saca el acceso.'
          : 'Con este correo entra a ver sus clases y sus pagos.'}
      >
        <Texto type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </Campo>

      {error && <Aviso>{error}</Aviso>}
      <Acciones texto="Guardar" haciendo="Guardando…" trabajando={guardando} alCancelar={alCerrar} />
    </form>
  );
}
