// ============================================================================
// Tomar asistencia — la primera pantalla que escribe en la base.
//
// Cada toque guarda al instante, sin botón de "guardar". Es a propósito: esto
// se usa parado en el medio de una sala, con el celular en una mano. Un
// formulario que hay que confirmar es un formulario que se pierde.
//
// SE TOCA A LOS QUE VINIERON (23/12/2026). Eran tres botones por alumno, y con doce
// anotados la lista medía dos pantallas y media. Ahora el renglón entero es el botón, y
// los que quedan sin tocar se marcan juntos abajo. Justificar es para después: aparece
// sólo en el que faltó.
//
// NO SE VUELVE A "SIN MARCAR". Tocar de nuevo al que vino lo pasa a "Faltó", que es la
// única corrección que tiene sentido, y si al final llegó, se lo toca otra vez.
//
// Al lado de cada nombre va la deuda. Es lo que evita que alguien tome la
// clase y se vaya sin pagar: no porque la app lo impida —no puede, la persona
// está parada en la sala— sino porque en el momento exacto en que le tomás
// asistencia tenés el número adelante y preguntás.
//
// LO QUE SE COBRA SALE DE ACÁ (migración 0055). Al que paga por clase se le cobra la que
// vino, la que faltó y la que quedó sin marcar. La justificada, no. Lo acomoda la base
// apenas se marca; acá se vuelve a leer lo que debe.
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import {
  traerInscripciones, traerAsistencias, marcarAsistencia, traerDeudas, guardarRecap,
  fecha, plata, porAlumno, diaSemana,
} from '../datos';
import type {
  Espacio, Grupo, Clase, Inscripcion, FilaDeuda, AlumnoDelGrupo,
  Asistencia as TipoAsistencia, EstadoAsistencia,
} from '../datos';

type Cuenta = { saldo: number; pendiente: number };
import { Marco, Portada, Aviso, Vacio, Cargando, Area, BarraAccion, Boton } from '../../comun/ui';
import { Avance, cuantaGente, FilaAsistencia, Panel, PanelConAvance, Rotulo } from '../../comun/Tarjetas';

const COMO = { present: 'vino', absent: 'falto', excused: 'justificado' } as const;

export default function Asistencia({
  espacio,
  grupo,
  clase,
  alVolver,
}: {
  espacio: Espacio;
  grupo: Grupo;
  clase: Clase;
  alVolver: () => void;
}) {
  const [inscriptos, setInscriptos] = useState<AlumnoDelGrupo[] | null>(null);
  // Los que estaban en pausa cuando empezó la clase (migración 0056). No van en la lista:
  // "Los otros 5 faltaron" los marcaría a ellos también.
  const [enPausa, setEnPausa] = useState<string[]>([]);
  // Lo marcado hasta ahora, por alumno. Se actualiza apenas tocás, sin
  // esperar a la base: si la base rechaza, se vuelve atrás y se avisa.
  const [marcas, setMarcas] = useState<Record<string, EstadoAsistencia>>({});
  const [cuentas, setCuentas] = useState<Record<string, Cuenta>>({});
  const [error, setError] = useState<string | null>(null);

  const ponerCuentas = (deudas: FilaDeuda[]) =>
    setCuentas(Object.fromEntries(
      deudas.map((d) => [d.alumno.id, { saldo: d.saldo, pendiente: d.pendiente }]),
    ));

  useEffect(() => {
    let vivo = true;
    setError(null);
    Promise.all([
      traerInscripciones(grupo.id),
      traerAsistencias(clase.id),
      traerDeudas(espacio.id),
    ])
      .then(([ins, asis, deudas]: [Inscripcion[], TipoAsistencia[], FilaDeuda[]]) => {
        if (!vivo) return;
        // Por persona y no por inscripción: un alumno que cambió de forma de
        // pago tiene dos arreglos encadenados y no por eso viene dos veces a
        // la clase. Y se mira la fecha DE LA CLASE, no la de hoy: quien se dio
        // de baja ayer igual tiene que poder figurar en la asistencia de una
        // clase de la semana pasada.
        const previas: Record<string, EstadoAsistencia> = {};
        asis.forEach((a) => { previas[a.student_id] = a.status; });
        const empieza = new Date(`${clase.date}T${clase.start_time ?? '00:00'}`);
        const pausado = ({ alumno }: AlumnoDelGrupo) =>
          alumno.paused_at !== null && !previas[alumno.id] && new Date(alumno.paused_at) <= empieza;
        const suyos = porAlumno(ins, clase.date).filter((g) => g.activo);
        setInscriptos(suyos.filter((g) => !pausado(g)));
        setEnPausa(suyos.filter(pausado).map((g) => g.alumno.full_name));
        setMarcas(previas);
        ponerCuentas(deudas);
      })
      .catch((e: Error) => vivo && setError(e.message));
    return () => { vivo = false; };
  }, [grupo.id, clase.id, espacio.id]);

  // Los guardados van en fila, uno atrás del otro. Como ahora el mismo renglón se toca
  // para los dos lados, dos toques seguidos salían casi juntos y podían llegar a la base
  // al revés: la pantalla decía una cosa y quedaba guardada la otra.
  const fila = useRef<Promise<void>>(Promise.resolve());

  function marcar(alumnos: string[], estado: EstadoAsistencia) {
    const antes = marcas;
    setMarcas((m) => ({ ...m, ...Object.fromEntries(alumnos.map((id) => [id, estado])) }));
    setError(null);
    fila.current = fila.current.then(async () => {
      try {
        await marcarAsistencia({ espacioId: espacio.id, claseId: clase.id, alumnos, estado });
      } catch (e) {
        // No entró: dejar la pantalla diciendo la verdad. Salvo que ya lo haya tocado de
        // nuevo, que entonces manda ese toque.
        setMarcas((m) => {
          const copia = { ...m };
          for (const id of alumnos) {
            if (copia[id] !== estado) continue;
            if (antes[id]) copia[id] = antes[id];
            else delete copia[id];
          }
          return copia;
        });
        setError((e as Error).message);
        return;
      }
      // Justificar saca el cobro de la clase, y dejar de justificar lo trae. Si falla, la
      // marca ya entró: queda el número de antes hasta la próxima vez que se abra.
      if (estado === 'excused' || alumnos.some((id) => antes[id] === 'excused')) {
        await traerDeudas(espacio.id).then(ponerCuentas).catch(() => {});
      }
    });
  }

  const gente = inscriptos ?? [];
  const sinMarcar = gente.filter(({ alumno }) => !marcas[alumno.id]);
  const vinieron = gente.filter(({ alumno }) => marcas[alumno.id] === 'present').length;
  const marcados = gente.length - sinMarcar.length;
  const pagaPorClase = (g: AlumnoDelGrupo) => g.vigente.billing_mode === 'per_session';
  // Para el que no sabe que se puede: sólo si hay alguien a quien le cambie algo.
  const faltoAlguienQuePagaPorClase =
    gente.some((g) => marcas[g.alumno.id] === 'absent' && pagaPorClase(g));
  // Recién cuando tocó a alguno: antes, "Los otros 12 faltaron" era lo primero que se veía.
  const puedeCerrar = marcados > 0 && sinMarcar.length > 0;

  return (
    <Marco
      conAccion={puedeCerrar}
      portada={
        <Portada
          titulo="Asistencia"
          bajada={[
            `${diaSemana(clase.date)} ${fecha(clase.date).slice(0, 5)}`,
            clase.start_time?.slice(0, 5),
            clase.title,
          ].filter(Boolean).join(' · ')}
          volver={{ texto: grupo.name, alTocar: alVolver }}
        />
      }
    >
      {error && <div className="mb-4"><Aviso>{error}</Aviso></div>}
      {!inscriptos && !error && <Cargando>Buscando…</Cargando>}
      {inscriptos?.length === 0 && (
        <Vacio>
          {enPausa.length > 0
            ? 'Todos los alumnos de este grupo están en pausa.'
            : 'Todavía no hay nadie anotado. Sumá a tus alumnos desde el grupo.'}
        </Vacio>
      )}

      {inscriptos && inscriptos.length > 0 && (
        // Cuánto va, en la misma tarjeta que la lista: es su encabezado.
        <PanelConAvance
          avance={
            <Avance
              // "Sin presentes" recién con todos marcados: antes, falta tocar a alguno.
              va={vinieron === 0
                ? sinMarcar.length > 0 ? 'Tocá a los que vinieron' : 'Sin presentes'
                : vinieron === 1 ? 'Vino 1' : `Vinieron ${vinieron}`}
              falta={marcados === 0 ? cuantaGente(inscriptos.length) : `${sinMarcar.length} sin marcar`}
              listo={sinMarcar.length === 0 ? 'Asistencia completa' : null}
              parte={marcados / inscriptos.length}
            />
          }
        >
          {inscriptos.map((g) => {
            const { alumno } = g;
            const cuenta = cuentas[alumno.id];
            const marca = marcas[alumno.id];
            // Lo que ya avisó que pagó no se le vuelve a pedir: se muestra lo que falta. Si
            // con eso queda al día, se muestra el pago que espera.
            const falta = Math.max((cuenta?.saldo ?? 0) - (cuenta?.pendiente ?? 0), 0);
            return (
              <FilaAsistencia
                key={alumno.id}
                nombre={alumno.full_name}
                foto={alumno.avatar_url}
                debe={falta > 0 ? plata(falta) : null}
                aviso={cuenta?.pendiente > 0 ? plata(cuenta.pendiente) : null}
                estado={marca ? COMO[marca] : undefined}
                noSeCobra={pagaPorClase(g)}
                alTocar={() => marcar([alumno.id], marca === 'present' ? 'absent' : 'present')}
                alJustificar={() => marcar([alumno.id], marca === 'excused' ? 'absent' : 'excused')}
              />
            );
          })}
        </PanelConAvance>
      )}
      {faltoAlguienQuePagaPorClase && (
        <p className="mt-3 text-sm leading-snug text-tenue">
          Al que paga por clase se le cobra aunque falte. Si te avisó, tocá Justificar y no
          se le cobra.
        </p>
      )}

      {enPausa.length > 0 && inscriptos && inscriptos.length > 0 && (
        <p className="mt-3 text-sm leading-snug text-tenue">
          En pausa: {enPausa.join(', ')}.
        </p>
      )}

      <Recap clase={clase} />

      {puedeCerrar && (
        <BarraAccion>
          <Boton type="button" onClick={() => marcar(sinMarcar.map((g) => g.alumno.id), 'absent')}>
            {sinMarcar.length === 1
              ? `${sinMarcar[0].alumno.full_name.split(' ')[0]} faltó`
              : `Los otros ${sinMarcar.length} faltaron`}
          </Boton>
        </BarraAccion>
      )}
    </Marco>
  );
}

// ----------------------------------------------------------------------------
// El recap va acá y no en un formulario aparte porque es el mismo momento
// real: terminó la clase, marcás quién vino y anotás lo que diste. Un profesor
// no va a entrar dos veces.
//
// Y no se guarda en cada tecla, como sí hace la asistencia: un texto a medio
// escribir no es un dato, es un borrador. Por eso acá sí hay botón.
// ----------------------------------------------------------------------------
function Recap({ clase }: { clase: Clase }) {
  const [texto, setTexto] = useState(clase.recap ?? '');
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar() {
    setGuardando(true);
    setGuardado(false);
    setError(null);
    try {
      await guardarRecap(clase.id, texto);
      setGuardado(true);
    } catch (e) {
      setError((e as Error).message);
    }
    setGuardando(false);
  }

  return (
    <>
      <Rotulo>Lo que vimos</Rotulo>
      <Panel>
        <Area
          aria-label="Lo que vimos en esta clase"
          value={texto}
          placeholder="Los temas, los ejercicios, lo que queda para practicar"
          onChange={(e) => { setTexto(e.target.value); setGuardado(false); }}
        />
        <p className="mt-2 text-sm leading-snug text-tenue">
          Tus alumnos lo leen después, en su app.
        </p>

        {error && <div className="mt-3"><Aviso>{error}</Aviso></div>}

        {/* La grilla es para que ocupe todo el ancho: `Boton` no recibe clases. */}
        <div className="mt-4 grid">
          <Boton type="button" onClick={guardar} disabled={guardando}>
            <span aria-live="polite">
              {guardando ? 'Guardando…' : guardado ? 'Guardado' : 'Guardar'}
            </span>
          </Boton>
        </div>
      </Panel>
    </>
  );
}
