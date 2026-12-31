// ============================================================================
// Lo que ve el alumno: sus clases y su cuenta.
//
// El recap va arriba de todo a propósito. Es el motivo por el que un alumno
// abre la app: quiere acordarse de las figuras que vio. El estado de cuenta
// es importante para el profesor, no para el alumno — ponerlo primero sería
// recibirlo con una factura.
// ============================================================================
import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import {
  misClases, misCargos, miSaldo, misPagos, declararPago,
  subirComprobante, COMPROBANTE_MAX_MB, misArreglos, misMediosDePago, queEnsena,
  misAsistencias, misCuotasPagadas, laFichaQueMeRepresenta, misFormasPorElegir,
} from '../datos';
import type {
  MiFicha, MiClase, MiCargo, MiPago, MiSaldo, MiArreglo, DondeTransferir as TipoDestino,
} from '../datos';
import type { Pestana } from '../../comun/ui';
import { fecha, diaLocal, plata, hoyISO, linkMapaDe, mesDeCorte, porMes } from '../formato';
import { agendaDelDia, cuantoFalta, diaSemana, diaYMes, duracionEnPalabras, NOMBRE_MES } from '../../comun/fechas';
import {
  Marco, Aviso, Vacio, Interior, Partes, useCarga, Campo, Texto, Boton, BotonSecundario,
  Navegacion, IconoClases, IconoCobros, IconoResumen, Hoja, Esqueleto, Avatar, Portada,
  Lista, Fila, Segmentos, ChipFecha, Etiqueta, Dato, CopiarDato, BarraAccion,
  Celebracion, Desplegable, EnEspera, claseAccionTenue,
} from '../../comun/ui';
import { claseEnlace, LaQueToca, MesPlegable, Panel, PanelDeLista } from '../../comun/Tarjetas';
import { vencidas, vencido } from '../../comun/palabras';
import ComoPago from './ComoPago';
import ElegirComoPago from './ElegirComoPago';
import Perfil from './Perfil';
import MiProgreso from './MiProgreso';
import MiHoja from './MiHoja';
import { BotonDeCuenta } from '../../comun/HojaDeCuenta';

export default function MiEscuela({
  ficha,
  fichas,
  alCambiarPerfil,
  alElegirEscuela,
}: {
  ficha: MiFicha;
  fichas: MiFicha[];         // todas las suyas, una por escuela
  alCambiarPerfil: () => void;
  // Sin ficha es "Mis escuelas", la pantalla que las muestra todas.
  alElegirEscuela: (fichaId: string | null) => void;
}) {
  const [hojaAbierta, setHojaAbierta] = useState(false);
  const [editando, setEditando] = useState(false);
  // El perfil es de la persona: se lee de la misma ficha esté en la escuela que esté.
  const yo = laFichaQueMeRepresenta(fichas);
  const varias = fichas.length > 1;

  // Van con la ficha y no con la escuela: ver abajo, en datos.ts, por que la
  // escuela sola no alcanza para decir "lo mio".
  const clases = useCarga(() => misClases(ficha), [ficha.id]);
  const cargos = useCarga(() => misCargos(ficha), [ficha.id]);
  const saldo = useCarga(() => miSaldo(ficha), [ficha.id]);
  const pagos = useCarga(() => misPagos(ficha), [ficha.id]);
  const arreglos = useCarga(() => misArreglos(ficha), [ficha.id]);
  // Si falla no se avisa: mientras no elige corre por clase, y se vuelve a preguntar
  // la próxima vez que entre.
  const porElegir = useCarga(() => misFormasPorElegir(ficha), [ficha.id]);
  const destinos = useCarga(() => misMediosDePago(ficha.tenant_id), [ficha.tenant_id]);
  const asistencias = useCarga(() => misAsistencias(ficha), [ficha.id]);
  // Si falla no se avisa: es un renglón de Progreso que no aparece, y lo demás anda.
  const cuotasPagadas = useCarga(() => misCuotasPagadas(ficha), [ficha.id]);
  // Dos pestañas y no cinco secciones apiladas. El alumno abre la app por una
  // de dos razones muy distintas —ver qué viene y repasar lo que vio, o mirar
  // cómo está de plata— y antes tenía que recorrer una página larga para
  // llegar a cualquiera de las dos.
  type Tab = 'clases' | 'cuenta' | 'progreso';
  const [tab, setTab] = useState<Tab>('clases');
  const escuela = ficha.escuela?.name ?? 'Mis clases';

  // Arriba de todo en Clases y en Pagos: hasta que conteste corre una forma de pago que
  // no eligió. En Progreso no, que no tiene nada que ver.
  const porResponder = (enHoja: boolean) => (porElegir.datos ?? []).map((f) => (
    <div key={f.grupo_id} className={enHoja ? undefined : 'mb-5'}>
      <ElegirComoPago
        forma={f}
        enHoja={enHoja}
        alElegir={() => {
          porElegir.recargar();
          arreglos.recargar();
          cargos.recargar();
          saldo.recargar();
        }}
      />
    </div>
  ));

  // La clase que todavía no terminó y que él paga aparte. Es a quien le sirve saber que, si
  // avisa, no se la cobran: al de la cuota no le cambia nada, y en pausa no se cobra ninguna.
  const seCobraSuelta = (c: MiClase): boolean => {
    const hoy = hoyISO();
    if (c.status === 'cancelled' || c.date < hoy || ficha.paused_at) return false;
    if (c.date === hoy && agendaDelDia([c])[0].estado === 'termino') return false;
    if (asistencias.datos?.some((a) => a.session_id === c.id && a.status === 'excused')) return false;
    return (arreglos.datos ?? []).some((a) =>
      a.grupo?.id === c.group_id && a.billing_mode === 'per_session'
      && a.grupo.price_per_session !== null
      && (!a.start_date || a.start_date <= c.date) && (!a.end_date || a.end_date >= c.date));
  };

  // No dice por qué: puede ser una deuda, un viaje o una lesión, y eso lo hablaron ellos.
  const enPausa = ficha.paused_at !== null && (
    <div className="mb-5">
      <EnEspera titulo="Tu lugar está en pausa">
        Hablá con tu profe para volver. Mientras tanto no se te cobra nada nuevo.
      </EnEspera>
    </div>
  );

  const pestanas: Pestana<Tab>[] = [
    { id: 'clases', texto: 'Clases', icono: IconoClases },
    // "Pagos" y no "Mi cuenta": en la app del profe "Mi cuenta" es el correo y cerrar
    // sesión, y muchos usan las dos.
    { id: 'cuenta', texto: 'Pagos', icono: IconoCobros },
    // El orden es el del uso: las clases se miran siempre, los pagos cuando hay que
    // pagar y el progreso de vez en cuando. El perfil no va acá: es de la persona y no
    // de esta escuela, y se abre desde el encabezado.
    { id: 'progreso', texto: 'Progreso', icono: IconoResumen },
  ];

  if (editando) {
    return (
      <Marco
        portada={
          <Portada titulo="Mi perfil" volver={{ texto: escuela, alTocar: () => setEditando(false) }} />
        }
      >
        <Perfil ficha={yo} alGuardar={alCambiarPerfil} />
      </Marco>
    );
  }

  return (
    <>
      <Navegacion<Tab> activa={tab} alElegir={setTab} pestanas={pestanas} />

      <Marco
        conBarra
        // Sólo Clases, que tiene las pestañas.
        apoya={tab === 'clases'}
        conAccion={tab === 'cuenta' && faltaAvisar(saldo.datos, pagos.datos) !== null}
        portada={
          <Portada
            apoya={tab === 'clases'}
            titulo={escuela}
            principal={<Avatar nombre={escuela} foto={ficha.escuela?.avatar_url} escuela />}
            bajada={queEnsena(ficha)}
            // A la izquierda la escuela, a la derecha vos.
            derecha={
              <BotonDeCuenta
                nombre={yo.full_name} foto={yo.avatar_url}
                etiqueta={varias ? 'Mis escuelas, mi perfil o cerrar sesión' : 'Mi perfil o cerrar sesión'}
                alTocar={() => setHojaAbierta(true)}
              />
            }
          />
        }
      >

      {tab === 'clases' && (
        <MisClases
          clases={clases.datos}
          error={clases.error}
          seCobraSuelta={seCobraSuelta}
          antes={<>{enPausa}{porResponder(true)}</>}
        />
      )}

      {tab === 'cuenta' && enPausa}
      {tab === 'cuenta' && porResponder(false)}

      {tab === 'progreso' && (
        <MiProgreso
          clases={clases.datos}
          asistencias={asistencias.datos}
          arreglos={arreglos.datos ?? []}
          cuotasPagadas={cuotasPagadas.datos ?? []}
          error={clases.error ?? asistencias.error}
        />
      )}

      {tab === 'cuenta' && (
        <MiCuenta
          ficha={ficha}
          clases={clases.datos ?? []}
          saldo={saldo.datos}
          errorSaldo={saldo.error}
          cargos={cargos.datos}
          pagos={pagos.datos}
          arreglos={arreglos.datos ?? []}
          errorArreglos={arreglos.error}
          destinos={destinos.datos ?? []}
          alCambiarArreglo={() => {
            porElegir.recargar();
            arreglos.recargar();
            cargos.recargar();
            saldo.recargar();
          }}
          alAvisar={() => {
            pagos.recargar();
            saldo.recargar();
          }}
        />
      )}

    </Marco>

      {hojaAbierta && (
        <MiHoja
          titulo={varias ? 'Mis escuelas y mi perfil' : 'Mi perfil'}
          yo={yo}
          cambio={varias
            ? { fichaActual: ficha.id, escuelas: fichas, alElegir: alElegirEscuela }
            : undefined}
          alEditar={() => { setHojaAbierta(false); setEditando(true); window.scrollTo(0, 0); }}
          alCerrar={() => setHojaAbierta(false)}
        />
      )}
    </>
  );
}

// ----------------------------------------------------------------------------
// Avisar una transferencia.
//
// No cobra nada ni mueve plata: deja anotado que el alumno dice haber
// transferido, y el profesor lo confirma. Es el paso que hoy es una captura de
// pantalla por WhatsApp.
// ----------------------------------------------------------------------------
function FormularioAviso({
  ficha,
  destinos,
  sugerido,
  alCerrar,
  alAvisar,
}: {
  ficha: MiFicha;
  destinos: TipoDestino[];
  sugerido: number;
  alCerrar: () => void;
  alAvisar: () => void;
}) {
  const [monto, setMonto] = useState(sugerido > 0 ? String(sugerido) : '');
  const [cuando, setCuando] = useState(hoyISO());
  const [nota, setNota] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const falta = sugerido > 0 && Number(monto) > 0 && Number(monto) < sugerido;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      // Primero el archivo y después el aviso: si el archivo falla, no queda
      // un aviso diciendo que hay comprobante cuando no lo hay.
      let comprobante: string | null = null;
      if (archivo) {
        comprobante = await subirComprobante(archivo, ficha.tenant_id, ficha.id);
      }
      await declararPago({
        tenant_id: ficha.tenant_id,
        student_id: ficha.id,
        amount: Number(monto),
        paid_on: cuando || null,
        note: nota.trim() || null,
        receipt_url: comprobante,
      });
      alAvisar();
    } catch (err) {
      setError((err as Error).message);
      setEnviando(false);
    }
  }

  return (
    <form
      onSubmit={enviar}
      className="flex flex-col gap-4"
    >
      {/* Los datos para transferir viven ACÁ y en ningún otro lado. Estuvieron
          un rato también como sección suelta en "Pagos", y era ruido: un
          alias no se consulta, se usa en un único momento. Ese momento es
          este — el alumno abre esta hoja para avisar que pagó y, si todavía no
          pagó, acá tiene el alias para hacerlo sin cerrar nada. */}
      {destinos.map((d) => (
        <div
          key={d.id}
          className="flex flex-col gap-2 rounded-2xl bg-fondo p-4"
        >
          <p className="text-sm text-tenue">
            Transferile a <span className="font-semibold text-tinta">{d.holder}</span>
            {d.bank ? ` · ${d.bank}` : ''}
          </p>
          {d.alias && <CopiarDato etiqueta="Alias" valor={d.alias} />}
          {d.cbu && <CopiarDato etiqueta="CBU / CVU" valor={d.cbu} />}
          {d.note && <p className="text-sm text-tenue">{d.note}</p>}
        </div>
      ))}

      <Campo etiqueta="Cuánto">
        <Texto
          type="number" min="1" step="any" required value={monto}
          onChange={(e) => setMonto(e.target.value)}
        />
      </Campo>

      {/* "Cuándo" a secas no dice cuándo QUÉ: el alumno podía entenderlo como
          "cuándo estás avisando", que es un dato que la app ya tiene sola. Es
          la fecha que su profe va a buscar en el resumen del banco, así que
          tiene que preguntar por la transferencia y no por el aviso. */}
      <Campo
        etiqueta="Cuándo transferiste"
        ayuda="La fecha que figura en tu comprobante. Si fue hoy, dejalo como está."
      >
        <Texto type="date" value={cuando} onChange={(e) => setCuando(e.target.value)} />
      </Campo>

      {falta && (
        <p className="rounded-xl bg-acento-suave px-4 py-3 text-sm leading-snug text-tinta">
          Estás avisando menos de lo que debés. Está bien si es una seña o un pago
          parcial — se va a descontar de lo que debés y el resto queda pendiente.
        </p>
      )}

      {/* Este campo NO va dentro de <Campo>, a diferencia de todos los demás.
          Campo envuelve a sus hijos en un <label>, y un campo de archivo
          adentro de su propio label se rompe: el clic abre el selector y el
          label le reenvía un segundo clic al mismo input, que lo cierra en el
          acto. Parece que el botón no hace nada. */}
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium text-tinta">Comprobante (opcional)</span>
        <input
          type="file"
          accept="image/*,application/pdf"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            if (f && f.size > COMPROBANTE_MAX_MB * 1024 * 1024) {
              setError(`El archivo pesa más de ${COMPROBANTE_MAX_MB} MB. Probá con una foto más chica.`);
              setArchivo(null);
              e.target.value = '';
              return;
            }
            setError(null);
            setArchivo(f);
          }}
          className="w-full rounded-xl border border-linea bg-campo p-2 text-sm text-tinta file:mr-3 file:min-h-9 file:rounded-full file:border-0 file:bg-acento-suave file:px-3.5 file:text-sm file:font-semibold file:text-acento"
        />
        <span className="text-xs leading-relaxed text-tenue">
          Una foto o el PDF del banco. Hasta {COMPROBANTE_MAX_MB} MB.
        </span>
        {archivo && (
          <span className="text-xs text-acento">{archivo.name}</span>
        )}
      </div>

      <Campo etiqueta="Algo que quieras aclarar (opcional)">
        <Texto
          value={nota} placeholder="Transferencia desde Mercado Pago"
          onChange={(e) => setNota(e.target.value)}
        />
      </Campo>

      {error && <Aviso>{error}</Aviso>}

      <p className="text-sm leading-snug text-tenue">
        Esto le avisa a tu profe. Tu cuenta se actualiza cuando lo confirme.
      </p>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <Boton type="submit" disabled={enviando}>
          {enviando ? (archivo ? 'Subiendo…' : 'Avisando…') : 'Avisar'}
        </Boton>
        <BotonSecundario type="button" onClick={alCerrar}>Cancelar</BotonSecundario>
      </div>
    </form>
  );
}

// ----------------------------------------------------------------------------
// MI CUENTA
//
// Antes esto eran cinco bloques apilados, cada uno con su propia caja: la
// tarjeta de "cómo pago" con los dos precios y un botón, el recuadro del
// saldo, una tarjeta por cada cargo, el botón de avisar y una tarjeta por cada
// pago. Todo cajas, todas del mismo peso: nada se destacaba y encontrar algo
// era recorrer la página entera.
//
// Ahora hay UNA caja y tres listas, en el orden de las preguntas que trae al
// alumno acá:
//
//   1. ¿Cuánto debo? — el número grande, con el botón de avisar adentro.
//      Pregunta y acción en el mismo bloque: si debe, lo que sigue es avisar
//      que transfirió.
//   2. ¿Por qué? — los cargos pendientes, en una lista plana.
//   3. ¿Qué pagué? — el historial, de a cinco.
//   4. ¿Cómo pago? — abajo del todo, porque es una decisión que se toma una
//      vez cada varios meses, no algo que se consulte. Cada grupo es un
//      renglón; el detalle y el cambio se abren tocándolo.
// ----------------------------------------------------------------------------
const PAGOS_DE_A = 5;

// QUÉ DÍA REPRESENTA A UN PAGO.
//
// El de la transferencia (paid_on), que es el que figura en el comprobante y
// el que la persona se acuerda. El del aviso (declared_at) es el respaldo:
// los pagos viejos, de antes de que el formulario pidiera la fecha, no tienen
// el otro. Se usa para ordenar y para mostrar, así que vive una sola vez.
const diaDelAviso = (p: MiPago): string => p.paid_on ?? diaLocal(p.declared_at);

function MiCuenta({
  ficha,
  clases,
  saldo,
  errorSaldo,
  cargos,
  pagos,
  arreglos,
  errorArreglos,
  destinos,
  alCambiarArreglo,
  alAvisar,
}: {
  ficha: MiFicha;
  clases: MiClase[];
  saldo: MiSaldo | null;
  errorSaldo: string | null;
  cargos: MiCargo[] | null;
  pagos: MiPago[] | null;
  arreglos: MiArreglo[];
  errorArreglos: string | null;
  destinos: TipoDestino[];
  alCambiarArreglo: () => void;
  alAvisar: () => void;
}) {
  const [declarando, setDeclarando] = useState(false);
  const [cuantosPagos, setCuantosPagos] = useState(PAGOS_DE_A);

  // LA HORA DE LA CLASE QUE SE COBRA
  //
  // Un cargo por clase vence el día de esa clase, pero el cargo no sabe de
  // qué clase se trata: `charges` cuelga de la inscripción, no de la sesión.
  // Lo que sí tenemos a mano son las clases del alumno, y la fecha alcanza
  // para cruzarlas — salvo que ese día haya dos, y ahí no se dice la hora en
  // vez de arriesgar la equivocada.
  const horaPorDia = new Map<string, string | null>();
  for (const c of clases) {
    if (c.status !== 'scheduled') continue;
    horaPorDia.set(c.date, horaPorDia.has(c.date) ? null : c.start_time);
  }

  const declarados = pagos?.filter((p) => p.status === 'declared') ?? [];
  const totalDeclarado = declarados.reduce((s, p) => s + p.amount, 0);
  const falta = faltaAvisar(saldo, pagos);

  // Lo que ya está confirmado, del más nuevo al más viejo. Es la respuesta a
  // "¿yo no había pagado marzo?", que hasta ahora la app no podía dar.
  //
  // La fecha que representa a un pago es SIEMPRE la de la transferencia: es
  // la que figura en el comprobante y la que la persona se acuerda. La del
  // aviso es el respaldo para los pagos viejos, de antes de que el formulario
  // pidiera la fecha.
  const confirmados = (pagos?.filter((p) => p.status === 'confirmed') ?? [])
    .map((p) => ({
      ...p,
      cuando: p.paid_on ?? diaLocal(p.confirmed_at ?? p.declared_at),
    }))
    .sort((a, b) => (a.cuando < b.cuando ? 1 : -1));

  const hoy = hoyISO();
  const pendientes = (cargos ?? []).filter((c) => c.pagado < c.amount);
  // La misma frontera que usa la vista en la base: sin fecha cuenta como
  // vencido, porque un cargo que nadie fechó se debe ahora.
  const vencidos = pendientes.filter((c) => !c.due_date || c.due_date <= hoy);
  // Y de esos, los que ya se pasaron. El que vence hoy se debe, pero todavía no
  // está atrasado: contarlo como "vencida" arriba contradecía su propia etiqueta,
  // que dice "Vence hoy".
  const atrasados = vencidos.filter((c) => c.due_date !== hoy);
  const porVenir = pendientes.filter((c) => c.due_date && c.due_date > hoy);

  // LA CLASE QUE TODAVÍA NO TERMINÓ se puede pagar, pero no es una deuda: si avisa que no
  // viene, el profe la justifica y el cobro se va (migración 0055).
  const sinTerminar = (c: MiCargo) => {
    if (!c.session_id) return false;
    if (c.due_date !== hoy) return c.due_date !== null && c.due_date > hoy;
    const clase = clases.find((x) => x.id === c.session_id);
    return clase !== undefined && agendaDelDia([clase])[0].estado !== 'termino';
  };
  const soloLaDeHoy = vencidos.length > 0 && vencidos.every(sinTerminar);

  return (
    <>
      {errorSaldo && <div className="mb-4"><Aviso>{errorSaldo}</Aviso></div>}

      {/* ------------------------------------------------------ el número */}
      {/* El número grande es lo VENCIDO y nada más (migración 0031). Lo que
          todavía no venció se dice abajo, en gris y en otra frase: el alumno
          tiene que poder ver lo que se le viene, pero no leerlo como una
          deuda. Antes la app le decía "$45.000, es lo que debés" sumando
          clases que no habían pasado.

          Y cuando no debe nada, no es un número: es una buena noticia. Un
          "Al día" en gris sobre el mismo papel que la deuda se lee igual que
          la deuda, y esta es la única pantalla donde el alumno viene con algo
          de miedo. */}
      {saldo !== null && saldo.debe === 0 && saldo.aFavor === 0 ? (
        <Celebracion titulo="Al día">
          No tenés nada vencido.
          {saldo.porVencer > 0
            && ` Lo próximo que te va a vencer son ${plata(saldo.porVencer)}.`}
        </Celebracion>
      ) : (
      <Panel>
        <Dato
          valor={
            saldo === null
              ? '…'
              : saldo.debe > 0
                ? plata(saldo.debe)
                : saldo.aFavor > 0
                  ? plata(saldo.aFavor)
                  : 'Al día'
          }
          al={
            saldo === null
              ? ''
              : saldo.debe > 0
                ? soloLaDeHoy ? 'es la clase de hoy' : 'es lo que debés hoy'
                : saldo.aFavor > 0
                  ? 'tenés a favor: se va a descontar de lo que venga'
                  : 'no tenés nada vencido'
          }
          // EL NÚMERO GRANDE NO VA EN ROJO.
          //
          // A 2,75rem y en negrita ya domina la pantalla por tamaño: pintarlo
          // además de rojo es decir dos veces lo mismo, y convierte la pantalla
          // en una carta de cobranzas. Esta es la única pantalla donde el
          // alumno entra con algo de miedo.
          //
          // El rojo baja a un renglón chico que dice qué venció y cuándo. Ahí
          // la alarma es específica y se puede hacer algo con ella; arriba era
          // sólo volumen.
          //
          // El saldo a favor sí se queda en verde: es una buena noticia y no
          // compite con nada.
          tono={saldo !== null && saldo.debe === 0 && saldo.aFavor > 0 ? 'ok' : 'normal'}
        >
          {saldo !== null && saldo.debe > 0 && atrasados.length > 0 && (
            <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-alerta">
              <svg
                viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                aria-hidden="true" className="h-4 w-4 shrink-0"
              >
                <circle cx="12" cy="12" r="9" strokeWidth="2" />
                <path d="M12 8v4M12 16h.01" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>
                {vencidas(atrasados.map((c) => c.concept), 'pago')}
                {atrasados.length === 1 && atrasados[0].due_date
                  && ` el ${fecha(atrasados[0].due_date)}`}
              </span>
            </p>
          )}
          {saldo !== null && saldo.porVencer > 0 && (
            <p className="mt-2 text-sm text-tenue">
              Y {plata(saldo.porVencer)} por las clases que vienen, que todavía no
              vencieron.
            </p>
          )}
        </Dato>
      </Panel>
      )}

      {/* EL PAGO QUE MANDASTE, DONDE SE VE.

          Esto vivía adentro del Dato, en 14px y en color de enlace, apretado
          entre la cifra y la lista de cargos. Es la pregunta con la que el
          alumno abre esta pantalla después de transferir —"¿le llegó?"— y era
          lo más difícil de encontrar de la pantalla.

          Va afuera del Dato y afuera del "Al día", porque vale en los dos
          casos: podés haber avisado un pago y no deber nada vencido. */}
      {declarados.length > 0 && (
        <div className="mt-3">
          <EnEspera
            titulo={`Avisaste ${plata(totalDeclarado)}: tu profe lo está revisando`}
            // Con un solo aviso, el resumen ya lo dice todo y abrir una lista
            // de un renglón para repetirlo sería trabajo sin premio. Con dos o
            // más, la suma esconde de qué está hecha: "$40.000" no te dice si
            // son los dos que mandaste o si uno se perdió en el camino.
            detalle={declarados.length > 1 ? (
              <ul>
                {[...declarados]
                  .sort((a, b) => (diaDelAviso(a) < diaDelAviso(b) ? 1 : -1))
                  .map((p) => (
                    <li
                      key={p.id}
                      className="flex items-baseline justify-between gap-3 border-t border-acento/20 py-1.5 first:border-t-0"
                    >
                      <span className="text-sm text-tenue">
                        {p.paid_on
                          ? `transferiste el ${fecha(p.paid_on)}`
                          : `avisaste el ${fecha(diaLocal(p.declared_at))}`}
                      </span>
                      <span className="plata shrink-0 text-sm font-semibold text-tinta">
                        {plata(p.amount)}
                      </span>
                    </li>
                  ))}
              </ul>
            ) : undefined}
          >
            {declarados.length === 1
              ? `Lo avisaste el ${fecha(diaLocal(declarados[0].declared_at))}. Cuando lo confirme, se descuenta de lo que debés.`
              : `Son ${declarados.length} avisos sin confirmar. Cuando los confirme, se descuentan de lo que debés.`}
          </EnEspera>
          {/* La puerta queda, pero sin insistir: puede haber hecho otra transferencia. */}
          {!falta && (
            <div className="mt-1 flex justify-center">
              <button type="button" className={claseAccionTenue} onClick={() => setDeclarando(true)}>
                Avisar otro pago
              </button>
            </div>
          )}
        </div>
      )}

      {/* "Ya transferí" colgaba del número y, apenas scrolleabas la lista de
          cargos, desaparecía. Es LA acción de esta pantalla: ahora queda
          pegada abajo con lo que debe a la izquierda, como el precio y el
          botón de reservar de cualquier app de turnos. Lo que tenés que
          saber y lo que tenés que hacer, juntos y siempre a la vista. */}
      {falta && (
        <BarraAccion
          conBarra dato={falta.dato}
          bajoDato={soloLaDeHoy && totalDeclarado === 0 ? 'la clase de hoy' : falta.bajoDato}
        >
          <Boton onClick={() => setDeclarando(true)}>
            {falta.monto > 0 ? 'Ya transferí' : 'Pagar por adelantado'}
          </Boton>
        </BarraAccion>
      )}

      {declarando && (
        <Hoja titulo="Avisar que transferí" alCerrar={() => setDeclarando(false)}>
          <FormularioAviso
            ficha={ficha}
            destinos={destinos}
            sugerido={falta?.monto ?? 0}
            alCerrar={() => setDeclarando(false)}
            alAvisar={() => { setDeclarando(false); alAvisar(); }}
          />
        </Hoja>
      )}

      {/* --------------------------------------------------- qué falta pagar */}
      {/* Dos listas y no una. "Qué te falta pagar" son los que ya vencieron:
          eso es lo que te pueden reclamar hoy. "Lo que viene" son las clases
          que todavía no pasaron, y están para que sepas cuánto te va a salir,
          no para que te preocupes. Mezclarlas era lo que inflaba el número. */}
      {vencidos.length > 0 && (
        <PanelDeLista titulo="Qué te falta pagar">
          {vencidos.map((c) => <FilaCargo key={c.id} cargo={c} horas={horaPorDia} />)}
        </PanelDeLista>
      )}
      {vencidos.some(sinTerminar) && <SiNoVenis />}

      {/* Esta y la de abajo arrancan CERRADAS, y la de arriba no.
          
          Lo que venció es lo único que hay que hacer algo al respecto; el
          resto es consulta. Tres listas largas una abajo de la otra obligan a
          scrollear por encima de lo que no se estaba buscando, y la de "lo
          que pagaste" crece con cada pago: la pantalla empeoraría cuanto más
          usás la app. */}
      {(porVenir.length > 0 || confirmados.length > 0) && <div className="mt-9" />}
      {porVenir.length > 0 && (
        <Desplegable
          titulo="Lo que viene"
          // Cada número con su palabra: decía "3 · $42.000".
          resumen={
            `${plata(porVenir.reduce((s, c) => s + (c.amount - c.pagado), 0))} en `
            + `${porVenir.length} ${porVenir.length === 1 ? 'pago' : 'pagos'}`
          }
        >
          <Lista enPanel>
            {porVenir.map((c) => <FilaCargo key={c.id} cargo={c} horas={horaPorDia} />)}
          </Lista>
          {/* Una sola vez en la pantalla: si ya está arriba, por la de hoy, acá no. */}
          {porVenir.some(sinTerminar) && !vencidos.some(sinTerminar) && (
            <div className="px-5 pb-5"><SiNoVenis /></div>
          )}
        </Desplegable>
      )}

      {/* ------------------------------------------------------ lo que pagué */}
      {confirmados.length > 0 && (
        <Desplegable
          titulo="Lo que pagaste"
          resumen={
            `${plata(confirmados.reduce((s, p) => s + p.amount, 0))} en `
            + `${confirmados.length} ${confirmados.length === 1 ? 'pago' : 'pagos'}`
          }
        >
          <Lista enPanel>
            {confirmados.slice(0, cuantosPagos).map((p) => (
              // Con el mes escrito. Iba el chip, que dice "mié 15" y no de qué
              // mes, justo en la lista donde se busca "¿no había pagado marzo?".
              <Fila
                key={p.id}
                titulo={diaYMes(p.cuando, hoy)}
                // Si no lo avisó él, se dice de dónde salió: si no, parece un error.
                detalle={p.loAnotoSuProfe
                  ? `${p.metodo === 'cash' ? 'en efectivo, ' : ''}lo anotó tu profe`
                  : p.note}
                valor={plata(p.amount)}
                bajoValor="confirmado"
              />
            ))}
          </Lista>
          {confirmados.length > cuantosPagos && (
            <div className="flex justify-center border-t border-linea p-4">
              <BotonSecundario
                type="button"
                onClick={() => setCuantosPagos((n) => n + PAGOS_DE_A)}
              >
                Ver {Math.min(PAGOS_DE_A, confirmados.length - cuantosPagos)} más
              </BotonSecundario>
            </div>
          )}
        </Desplegable>
      )}

      {/* --------------------------------------------------------- cómo pago */}
      {errorArreglos && <div className="mt-6"><Aviso>{errorArreglos}</Aviso></div>}
      <ComoPago arreglos={arreglos} alCambiar={alCambiarArreglo} />
    </>
  );
}

// ¿TIENE SENTIDO OFRECERLE PAGAR?
//
// No siempre. Un alumno con $7.000 a favor y nada vencido no tiene nada que
// transferir: esa plata se va a ir descontando sola de lo que venga. Ponerle
// "Ya transferí" adelante es pedirle que pague algo que ya pagó, y lo primero
// que va a hacer es escribirle al profe para preguntar si se equivocó.
//
// Tampoco si ya avisó. Con $36.000 vencidos y $36.000 avisados le seguía apareciendo
// "Ya transferí" por los mismos $36.000, y tocarlo de nuevo le mandaba al profe dos
// avisos de una sola transferencia. Lo avisado se descuenta: si avisó una parte, se
// ofrece el resto.
//
// Sí tiene sentido en dos casos: le falta avisar algo de lo que debe, o no debe nada
// pero tiene cargos por vencer y nada que los cubra — ahí pagar por adelantado es una
// decisión suya, no una confusión.
//
// Vive acá porque la saben dos lugares: la barra que muestra el botón y el Marco que le
// hace lugar abajo. Sin los pagos cargados no se ofrece nada: todavía no se sabe.
function faltaAvisar(
  saldo: MiSaldo | null,
  pagos: MiPago[] | null,
): { monto: number; dato: string; bajoDato: string } | null {
  if (saldo === null || pagos === null) return null;
  const avisado = pagos.filter((p) => p.status === 'declared').reduce((s, p) => s + p.amount, 0);
  if (saldo.debe > 0) {
    const monto = saldo.debe - avisado;
    if (monto <= 0) return null;
    return { monto, dato: plata(monto), bajoDato: avisado > 0 ? 'te falta pagar' : 'debés hoy' };
  }
  if (saldo.aFavor > 0 || saldo.porVencer <= avisado) return null;
  return { monto: 0, dato: 'Al día', bajoDato: 'no debés nada' };
}

function SiNoVenis() {
  return (
    <p className="mt-3 text-sm leading-snug text-tenue">
      Si no podés venir, avisale a tu profe y la clase no se cobra.
    </p>
  );
}

// Un cargo, en una fila. Sale aparte porque ahora se dibuja en dos listas.
//
// DOS COSAS QUE PARECEN UNA.
//
// La primera es el tiempo verbal. "Vence el 20/10/2026" en un cargo del 20 de
// octubre que ya pasó está diciendo que todavía falta: el alumno lee que tiene
// tiempo cuando en realidad está atrasado. Un cargo que venció habla en
// pasado, como cualquiera que cuente lo que pasó.
//
// La segunda es que se note. En una lista donde todas las filas se ven igual,
// lo vencido y lo que viene pesan lo mismo, y lo que pesa distinto es
// justamente lo único que hay que hacer. Sin cajas que teñir, lo que marca la
// diferencia es el color del número y el de la fecha.
function FilaCargo({
  cargo,
  horas,
}: {
  cargo: MiCargo;
  horas: Map<string, string | null>;
}) {
  const falta = cargo.amount - cargo.pagado;
  const hoy = hoyISO();

  // TRES ESTADOS, NO DOS.
  //
  // "Venció el 29/10" el mismo 29 de octubre es falso y además suena a reto:
  // el alumno todavía no llegó tarde a nada, la clase es en unas horas. Y
  // "vence el 29/10" leído el 29 tampoco sirve, porque no dice que es HOY.
  //
  //   pasado  → venció el 20/10        rojo, es deuda
  //   hoy     → vence hoy a las 20:00  color de marca, es un aviso
  //   futuro  → vence el 5/11          gris, es información
  //
  // La hora sale de la clase de ese día, que es lo que el alumno tiene en la
  // cabeza: "la de las ocho", no "el cargo del 29".
  const atrasado = !cargo.due_date || cargo.due_date < hoy;
  const esHoy = cargo.due_date === hoy;
  const hora = esHoy ? horas.get(hoy) : null;

  const cuando = !cargo.due_date
    ? null
    : atrasado
      ? `venció el ${fecha(cargo.due_date)}`
      : esHoy
        ? `vence hoy${hora ? ` a las ${hora.slice(0, 5)}` : ''}`
        : `vence el ${fecha(cargo.due_date)}`;

  // EL COLOR LO LLEVA LA PASTILLA, Y NADA MÁS.
  //
  // Antes el estado se decía tres veces en la misma fila: la fecha en rojo,
  // el monto en rojo y nada que lo nombrara. Dos cargos vencidos eran cuatro
  // cosas rojas en pantalla para decir una, y el ojo se iba al color en vez
  // de ir al dato.
  //
  // Ahora el estado tiene UN lugar —la pastilla— y la fecha y el monto van
  // en tinta, como cualquier otro dato. La fila dice lo mismo y grita una
  // sola vez.
  const estado = atrasado
    ? { tono: 'alerta' as const, texto: vencido(cargo.concept) }
    : esHoy
      ? { tono: 'espera' as const, texto: 'Vence hoy' }
      : null;

  return (
    <Fila
      titulo={cargo.concept}
      // UN RENGLÓN POR IDEA.
      //
      // Era un contenedor flex, que no se puede partir entre líneas: en un
      // teléfono la fila se iba de ancho y la fecha quedaba cortada a la
      // mitad ("venció el 01/11/"), que es justo el dato que el alumno vino
      // a buscar.
      //
      // Dejarlo como texto corrido lo arreglaba, pero el corte caía donde
      // entrara: podía quedar "venció el" arriba y la fecha abajo. Así que
      // los dos pedazos son bloques y cada uno se queda en lo suyo —cuánto
      // falta arriba, cuándo venció abajo— y la fecha no se parte nunca.
      detalle={
        <>
          {cargo.pagado > 0 && (
            <span className="block">
              pagaste {plata(cargo.pagado)} · falta {plata(falta)}
            </span>
          )}
          {cuando && <span className="block">{cuando}</span>}
        </>
      }
      estado={estado && <Etiqueta tono={estado.tono}>{estado.texto}</Etiqueta>}
      valor={plata(falta)}
    />
  );
}

// ----------------------------------------------------------------------------
// LAS CLASES DEL ALUMNO
//
// Antes esto eran dos listas infinitas, una abajo de la otra: todas las clases
// que vienen y todas las que pasaron. Con un grupo semanal eso son cuarenta
// renglones iguales en los que no hay dónde apoyar la vista, y lo que el
// alumno realmente venía a buscar —cuándo es la próxima, qué vimos la última
// vez— quedaba enterrado.
//
// Ahora hay tres cosas, en el orden en que se necesitan:
//
//   1. Dos pestañas, no dos listas apiladas: "Próximas" y "Ya vimos".
//   2. Lo primero de "Próximas" es la clase que toca, en negrita. Es la pregunta
//      que trae al alumno a la app: contestada de un vistazo, no hace falta más.
//   3. Abajo, los meses, que se abren y se cierran. Filas cortas con el chip de
//      fecha adelante. El detalle completo —la dirección, el mapa, el resumen de lo que se vio— se abre
//      tocando la fila, en una hoja. Una lista se recorre; un detalle se mira.
// ----------------------------------------------------------------------------
// Los meses que se muestran de una. Cerrados son un renglón cada uno, así que entran
// varios; con tres años de clases, treinta y seis no.
const MESES_DE_A = 6;

function MisClases({
  clases,
  error,
  seCobraSuelta,
  antes,
}: {
  clases: MiClase[] | null;
  error: string | null;
  seCobraSuelta: (c: MiClase) => boolean;
  antes?: ReactNode;         // lo que hay que contestar primero, si hay algo
}) {
  type Cual = 'proximas' | 'vimos';
  const [cual, setCual] = useState<Cual>('proximas');
  const [limite, setLimite] = useState(MESES_DE_A);
  const [abierta, setAbierta] = useState<MiClase | null>(null);

  // Cuando termina la clase de hoy pasa a mandar la que sigue, sin recargar.
  const [, refrescar] = useState(0);
  useEffect(() => {
    const t = setInterval(() => refrescar((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  const hoy = hoyISO();
  // La base las trae de la más nueva a la más vieja. Las que vienen hay que
  // darlas vuelta: lo primero que se busca es lo más cercano.
  const queVienen = (clases ?? []).filter((c) => c.date >= hoy).reverse();
  const vimos = (clases ?? []).filter((c) => c.date < hoy);

  // Las de verdad: una clase cancelada no es la próxima clase.
  const enPie = queVienen.filter((c) => c.status !== 'cancelled');
  const deHoy = enPie.filter((c) => c.date === hoy);
  const proxima = enPie.find((c) => c.date > hoy) ?? null;
  // Con las de hoy terminadas, lo que importa es cuándo vuelve. Al revés que el
  // profe, el alumno no tiene nada pendiente con la clase que ya pasó.
  const agenda = agendaDelDia(deHoy);
  const quedaHoy = agenda.some((x) => x.estado !== 'termino');
  const mostrarHoy = deHoy.length > 0 && (quedaHoy || !proxima);

  // La lista sigue DESDE la que toca: la misma clase aparecía arriba y otra vez en
  // el primer renglón.
  const arriba = mostrarHoy ? agenda.map((x) => x.clase) : proxima ? [proxima] : [];
  const lista = cual === 'proximas' ? queVienen.filter((c) => !arriba.includes(c)) : vimos;
  const tramos = porMes(lista, (c) => c.date);

  const tituloDeArriba = !mostrarHoy ? 'Tu próxima clase'
    : arriba.length === 1 ? 'Tu clase de hoy'
    : `Hoy tenés ${arriba.length} clases`;
  const cuandoEsArriba = !mostrarHoy ? proxima && cuantoFalta(proxima.date, hoy)
    : arriba.length > 1 ? null
    : agenda[0].estado === 'ahora' ? 'ahora'
    : agenda[0].estado === 'termino' ? 'ya terminó'
    : null;

  function elegir(c: Cual) {
    setCual(c);
    setLimite(MESES_DE_A);
  }

  const fila = (c: MiClase, fuerte = false) => {
    const cancelada = c.status === 'cancelled';
    const paso = cual === 'vimos';
    return (
      <Fila
        key={c.id}
        principal={<ChipFecha iso={c.date} apagado={cancelada || paso} />}
        titulo={
          <span className={cancelada ? 'line-through opacity-60' : fuerte ? 'font-bold' : undefined}>
            {paso ? (c.title ?? c.grupo?.name ?? 'Clase') : (c.grupo?.name ?? 'Clase')}
          </span>
        }
        detalle={
          cancelada
            ? 'cancelada'
            : paso
              // Un renglón, así todas miden lo mismo. Entero se lee al tocarla.
              ? <span className="block truncate">{c.recap ?? 'tu profe todavía no anotó nada'}</span>
              // En la que toca, además de qué es: en una escuela que da bachata y salsa,
              // "Regulares martes" no dice a cuál vas.
              : fuerte
                ? [c.grupo?.disciplina?.name, lugarDe(c)].filter(Boolean).join(' · ')
                : lugarDe(c)
        }
        // En las que pasaron la hora ya no dice nada, y el resumen necesita el ancho.
        valor={!paso && c.start_time
          ? <span className={fuerte ? 'font-bold' : undefined}>{c.start_time.slice(0, 5)}</span>
          : undefined}
        alTocar={() => setAbierta(c)}
      />
    );
  };

  return (
    <>
      <Segmentos<Cual>
        valor={cual}
        alElegir={elegir}
        opciones={[
          { id: 'proximas', texto: 'Próximas', cuantos: queVienen.length },
          { id: 'vimos', texto: 'Ya vimos', cuantos: vimos.length },
        ]}
      />

      {/* `key` para que al cambiar de pestaña los meses vuelvan a como vienen: el primero
          abierto y el resto cerrado. */}
      <Interior key={cual}>
        {antes}
        {error && <Aviso>{error}</Aviso>}
        {!clases && !error && <Esqueleto />}
        {clases && arriba.length + lista.length === 0 && (
          <Vacio>
            {clases.length === 0
              ? 'Todavía no hay clases.'
              : cual === 'proximas'
                ? 'No tenés próximas clases.'
                : 'Todavía no tuviste ninguna clase.'}
          </Vacio>
        )}
        {clases && cual === 'vimos' && lista.length === 0 && arriba.length > 0 && (
          <Vacio>Todavía no tuviste ninguna clase.</Vacio>
        )}

        {(tramos.length > 0 || (cual === 'proximas' && arriba.length > 0)) && (
          <Partes>
            {cual === 'proximas' && arriba.length > 0 && (
              <LaQueToca titulo={tituloDeArriba} cuando={cuandoEsArriba}>
                {arriba.map((c) => fila(c, true))}
              </LaQueToca>
            )}
            {tramos.slice(0, limite).map((t, i) => (
              <MesPlegable
                key={t.mes} mes={mesDeCorte(t.mes, hoy)} cuantas={t.items.length}
                abiertoAlPrincipio={i === 0}
              >
                {t.items.map((c) => fila(c))}
              </MesPlegable>
            ))}
            {tramos.length > limite && (
              <div className="flex justify-center p-4">
                <BotonSecundario type="button" onClick={() => setLimite((n) => n + MESES_DE_A)}>
                  Ver más meses
                </BotonSecundario>
              </div>
            )}
          </Partes>
        )}
      </Interior>

      {abierta && (
        <Hoja titulo={diaLargo(abierta.date)} alCerrar={() => setAbierta(null)}>
          <DetalleClase clase={abierta} />
          {/* Acá y no sólo en Pagos: el que no puede ir abre la clase. */}
          {seCobraSuelta(abierta) && <SiNoVenis />}
        </Hoja>
      )}
    </>
  );
}

// El lugar de una clase: el suyo si lo tiene, si no el del grupo. Una clase
// online no tiene lugar — tiene enlace, que es otra cosa y se muestra aparte.
function lugarDe(c: MiClase): string | null {
  if (c.grupo?.online) return 'online';
  return c.venue ?? c.grupo?.venue ?? null;
}

function direccionDe(c: MiClase): string | null {
  return c.address ?? c.grupo?.address ?? null;
}

// 'Jueves 23 de octubre'. En el detalle la fecha se lee, no se compara: ahí el
// día de la semana vale más que el número.
function diaLargo(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  const dia = diaSemana(iso);
  return `${dia[0].toUpperCase()}${dia.slice(1)} ${d} de ${NOMBRE_MES[m - 1]}`;
}

// ----------------------------------------------------------------------------
// El detalle de una clase: el lugar, el mapa, lo que se vio. Es la misma hoja que
// abre el profe del otro lado, con la fecha de título y el resumen en su recuadro.
// ----------------------------------------------------------------------------
function DetalleClase({ clase }: { clase: MiClase }) {
  const address = direccionDe(clase);
  const cancelada = clase.status === 'cancelled';
  const online = clase.grupo?.online;
  const yaFue = clase.date < hoyISO();

  return (
    <div>
      <p className="text-xl font-bold leading-tight tracking-[-0.025em] text-tinta">
        {clase.title ?? clase.grupo?.name ?? 'Clase'}
      </p>
      <p className="plata mt-1 leading-snug text-tenue">
        {[
          clase.start_time?.slice(0, 5),
          duracionEnPalabras(clase.duration_min),
          clase.title ? clase.grupo?.name : clase.grupo?.disciplina?.name,
          lugarDe(clase),
        ].filter(Boolean).join(' · ')}
      </p>
      {cancelada && <div className="mt-2"><Etiqueta>Cancelada</Etiqueta></div>}

      {/* Online y presencial son dos cosas distintas y se muestran distinto:
          una abre un mapa, la otra abre una videollamada. Ofrecerle "cómo
          llegar" a alguien que cursa desde su casa es ruido; no ofrecerle
          nada cuando la clase es online es dejarlo afuera. */}
      {online ? (
        clase.grupo?.meeting_url ? (
          <a
            href={clase.grupo.meeting_url} target="_blank" rel="noreferrer"
            className={claseEnlace + ' mt-3'}
          >
            Entrar a la clase
          </a>
        ) : !cancelada && clase.date >= hoyISO() && (
          <p className="mt-3 text-sm leading-snug text-tenue">
            Tu profe todavía no cargó el enlace. Escribile antes de la clase.
          </p>
        )
      ) : address && (
        <a
          href={linkMapaDe(address)} target="_blank" rel="noreferrer"
          className={claseEnlace + ' mt-3'}
        >
          Cómo llegar · {address}
        </a>
      )}

      {/* En una que todavía no fue no hay nada que haber visto. */}
      {(clase.recap || (yaFue && !cancelada)) && (
        <div className="mt-5 rounded-2xl bg-fondo p-4">
          <p className="text-sm font-semibold text-tinta">Lo que vimos</p>
          <p className={'mt-1 whitespace-pre-line leading-relaxed ' + (clase.recap ? 'text-tinta' : 'text-tenue')}>
            {clase.recap ?? 'Tu profe todavía no anotó lo que vieron.'}
          </p>
        </div>
      )}
    </div>
  );
}
