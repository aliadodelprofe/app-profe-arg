// ============================================================================
// Lo que ve el alumno: sus clases y su cuenta.
//
// El recap va arriba de todo a propósito. Es el motivo por el que un alumno
// abre la app: quiere acordarse de las figuras que vio. El estado de cuenta
// es importante para el profesor, no para el alumno — ponerlo primero sería
// recibirlo con una factura.
// ============================================================================
import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  misClases, misCargos, miSaldo, misPagos, declararPago,
  subirComprobante, COMPROBANTE_MAX_MB, misArreglos, misMediosDePago, queEnsena,
  misAsistencias, misCuotasPagadas,
} from '../datos';
import type {
  MiFicha, MiClase, MiCargo, MiPago, MiSaldo, MiArreglo, DondeTransferir as TipoDestino,
} from '../datos';
import type { Pestana } from '../../comun/ui';
import { fecha, diaLocal, plata, hoyISO, linkMapaDe, mesDeCorte, porMes } from '../formato';
import { agendaDelDia, diaSemana, diaYMes, duracionEnPalabras, NOMBRE_MES } from '../../comun/fechas';
import {
  Marco, Aviso, Vacio, Destacada, AgendaDeHoy, useCarga, Campo, Texto, Boton, BotonSecundario,
  Navegacion, IconoClases, IconoCobros, IconoResumen, Hoja, Esqueleto, Avatar, Portada,
  Lista, Fila, Segmentos, ChipFecha, Etiqueta, Dato, CopiarDato, BarraAccion,
  Celebracion, Desplegable, EnEspera,
} from '../../comun/ui';
import { claseEnlace, Panel, PanelDeLista, PanelDeMes } from '../../comun/Tarjetas';
import { vencidas, vencido } from '../../comun/palabras';
import ComoPago from './ComoPago';
import Perfil from './Perfil';
import MiProgreso from './MiProgreso';

export default function MiEscuela({
  ficha,
  alCambiarPerfil,
  alCambiarEscuela,
}: {
  ficha: MiFicha;
  alCambiarPerfil?: () => void;
  // Solo viene cuando la persona cursa en más de una escuela. Es el nombre de la
  // escuela, arriba, y lleva a "Mis escuelas", donde además está el perfil.
  alCambiarEscuela?: () => void;
}) {
  // Van con la ficha y no con la escuela: ver abajo, en datos.ts, por que la
  // escuela sola no alcanza para decir "lo mio".
  const clases = useCarga(() => misClases(ficha), [ficha.id]);
  const cargos = useCarga(() => misCargos(ficha), [ficha.id]);
  const saldo = useCarga(() => miSaldo(ficha), [ficha.id]);
  const pagos = useCarga(() => misPagos(ficha), [ficha.id]);
  const arreglos = useCarga(() => misArreglos(ficha), [ficha.id]);
  const destinos = useCarga(() => misMediosDePago(ficha.tenant_id), [ficha.tenant_id]);
  const asistencias = useCarga(() => misAsistencias(ficha), [ficha.id]);
  // Si falla no se avisa: es un renglón de Progreso que no aparece, y lo demás anda.
  const cuotasPagadas = useCarga(() => misCuotasPagadas(ficha), [ficha.id]);
  // Dos pestañas y no cinco secciones apiladas. El alumno abre la app por una
  // de dos razones muy distintas —ver qué viene y repasar lo que vio, o mirar
  // cómo está de plata— y antes tenía que recorrer una página larga para
  // llegar a cualquiera de las dos.
  type Tab = 'clases' | 'cuenta' | 'progreso' | 'perfil';
  const [tab, setTab] = useState<Tab>('clases');
  const escuela = ficha.escuela?.name ?? 'Mis clases';

  const pestanas: Pestana<Tab>[] = [
    { id: 'clases', texto: 'Clases', icono: IconoClases },
    { id: 'cuenta', texto: 'Mi cuenta', icono: IconoCobros },
    // Después de la plata y antes del perfil: el orden es el del uso. Las
    // clases se miran siempre, la cuenta cuando hay que pagar, el progreso
    // de vez en cuando y el perfil casi nunca.
    { id: 'progreso', texto: 'Progreso', icono: IconoResumen },
    // EL PERFIL ESTÁ EN UN SOLO LUGAR, y cuál depende de cuántas escuelas haya.
    //
    // El perfil es de la persona y no de la escuela. Quien cursa en varias lo
    // tiene en "Mis escuelas", que es la pantalla que está por encima de todas:
    // tenerlo también acá adentro hacía pensar que era otro, el de esta escuela.
    // Y encima mostraba otra cosa, porque cada lado leía una ficha distinta.
    //
    // Quien cursa en una sola nunca ve esa pantalla —entra derecho acá— así que
    // para él vive en esta barra. Si no, no tendría cómo cambiarse la foto ni
    // cómo salir de su cuenta.
    //
    // En vez del muñequito genérico, su propia cara: es la señal más clara de
    // "acá estoy yo".
    ...(alCambiarEscuela ? [] : [{
      id: 'perfil' as const,
      texto: 'Perfil',
      icono: <Avatar nombre={ficha.full_name} foto={ficha.avatar_url} tam="nav" />,
    }]),
  ];

  return (
    <>
      <Navegacion<Tab> activa={tab} alElegir={setTab} pestanas={pestanas} />

      {/* A la izquierda la escuela, a la derecha vos. Antes estaban las dos
          caras del mismo lado: al lado del nombre de la escuela iba la foto
          DEL ALUMNO, y abajo la misma foto otra vez en el perfil.

          Y como la escuela está a la izquierda, tocarla es cambiar de
          escuela. Es donde lo busca cualquiera que haya usado una app con
          varias cuentas: se toca el lugar que dice dónde estás parado. */}
      <Marco
        conBarra
        conAccion={tab === 'cuenta' && hayQuePagar(saldo.datos)}
        portada={
          <Portada
            titulo={escuela}
            // Dice adónde lleva y no qué se hace: con "Cambiar de escuela" nadie
            // imaginaba que ahí también estaban su perfil y el botón de salir.
            bajada={alCambiarEscuela ? 'Mis escuelas y mi perfil' : queEnsena(ficha)}
            principal={<Avatar nombre={escuela} foto={ficha.escuela?.avatar_url} />}
            alTocar={alCambiarEscuela}
          />
        }
      >

      {tab === 'clases' && (
        <MisClases
          clases={clases.datos}
          error={clases.error}
        />
      )}

      {tab === 'progreso' && (
        <MiProgreso
          clases={clases.datos}
          asistencias={asistencias.datos}
          arreglos={arreglos.datos ?? []}
          cuotasPagadas={cuotasPagadas.datos ?? []}
          error={clases.error ?? asistencias.error}
        />
      )}

      {tab === 'perfil' && (
        <Perfil ficha={ficha} alGuardar={() => alCambiarPerfil?.()} />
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
          un rato también como sección suelta en "Mi cuenta", y era ruido: un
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
                ? 'es lo que debés hoy'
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
        </div>
      )}

      {/* "Ya transferí" colgaba del número y, apenas scrolleabas la lista de
          cargos, desaparecía. Es LA acción de esta pantalla: ahora queda
          pegada abajo con lo que debe a la izquierda, como el precio y el
          botón de reservar de cualquier app de turnos. Lo que tenés que
          saber y lo que tenés que hacer, juntos y siempre a la vista. */}
      {hayQuePagar(saldo) && (
      <BarraAccion
        conBarra
        dato={saldo === null
          ? null
          : saldo.debe > 0
            ? plata(saldo.debe)
            : saldo.aFavor > 0
              ? plata(saldo.aFavor)
              : 'Al día'}
        bajoDato={saldo === null
          ? null
          : saldo.debe > 0
            ? 'debés hoy'
            : saldo.aFavor > 0
              ? 'a favor tuyo'
              : 'no debés nada'}
      >
        <Boton onClick={() => setDeclarando(true)}>
          {saldo && saldo.debe > 0 ? 'Ya transferí' : 'Pagar por adelantado'}
        </Boton>
      </BarraAccion>
      )}

      {declarando && (
        <Hoja titulo="Avisar que transferí" alCerrar={() => setDeclarando(false)}>
          <FormularioAviso
            ficha={ficha}
            destinos={destinos}
            sugerido={saldo?.debe ?? 0}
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
                detalle={p.note}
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
// Sí tiene sentido en dos casos: debe algo ahora, o no debe nada pero tiene
// cargos por vencer y ningún saldo a favor que los cubra — ahí pagar por
// adelantado es una decisión suya, no una confusión.
//
// Vive acá arriba porque la saben dos lugares: la barra que muestra el botón
// y el Marco que le hace lugar abajo.
function hayQuePagar(saldo: MiSaldo | null): boolean {
  if (saldo === null) return false;
  if (saldo.debe > 0) return true;
  return saldo.aFavor === 0 && saldo.porVencer > 0;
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
//   1. La próxima clase, sola y grande. Es la pregunta que trae al alumno a
//      la app. Si la contesta de un vistazo, no hace falta que lea nada más.
//   2. Dos solapas, no dos listas apiladas: "Próximas" y "Ya vimos".
//   3. Filas cortas con el chip de fecha adelante, de a ocho. El detalle
//      completo —la dirección, el mapa, el resumen de lo que se vio— se abre
//      tocando la fila, en una hoja. Una lista se recorre; un detalle se mira.
// ----------------------------------------------------------------------------
const DE_A = 8;

function MisClases({
  clases,
  error,
}: {
  clases: MiClase[] | null;
  error: string | null;
}) {
  type Cual = 'proximas' | 'vimos';
  const [cual, setCual] = useState<Cual>('proximas');
  const [limite, setLimite] = useState(DE_A);
  const [abierta, setAbierta] = useState<MiClase | null>(null);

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
  const quedaHoy = agendaDelDia(deHoy).some((x) => x.estado !== 'termino');
  const mostrarHoy = deHoy.length > 0 && (quedaHoy || !proxima);

  // La lista sigue DESDE la destacada: la misma clase aparecía arriba grande y
  // otra vez en el primer renglón.
  const arriba = mostrarHoy ? deHoy : proxima ? [proxima] : [];
  const proximas = queVienen.filter((c) => !arriba.includes(c));
  const lista = cual === 'proximas' ? proximas : vimos;

  // De qué es, además del nombre del grupo: en una escuela que da bachata y
  // salsa, "Regulares martes" no dice a cuál vas.
  const tarjeta = (c: MiClase) => ({
    iso: c.date,
    titulo: c.grupo?.name ?? 'Clase',
    hora: c.start_time?.slice(0, 5),
    detalle: [c.grupo?.disciplina?.name, lugarDe(c)].filter(Boolean).join(' · '),
    alTocar: () => setAbierta(c),
  });

  // Lo que efectivamente se dibuja, ya cortado por mes.
  const tramos = porMes(lista.slice(0, limite), (c) => c.date);

  function elegir(c: Cual) {
    setCual(c);
    setLimite(DE_A);
  }

  if (error) return <Aviso>{error}</Aviso>;
  if (!clases) return <Esqueleto />;
  if (clases.length === 0) return <Vacio>No hay clases cargadas todavía.</Vacio>;

  return (
    <>
      {(mostrarHoy || proxima) && (
        <div className="mb-6">
          {mostrarHoy
            ? <AgendaDeHoy clases={deHoy} tarjeta={tarjeta} />
            : proxima && <Destacada {...tarjeta(proxima)} etiqueta="Tu próxima clase" />}
        </div>
      )}

      <Segmentos<Cual>
        valor={cual}
        alElegir={elegir}
        opciones={[
          { id: 'proximas', texto: 'Próximas', cuantos: proximas.length },
          { id: 'vimos', texto: 'Ya vimos', cuantos: vimos.length },
        ]}
      />

      {lista.length === 0 && (
        cual === 'proximas' && arriba.length > 0 ? (
          <p className="py-4 text-center text-tenue">
            Por ahora no hay más clases cargadas después de {arriba.length === 1 ? 'esa' : 'esas'}.
          </p>
        ) : (
          <Vacio>
            {cual === 'proximas'
              ? 'No hay clases cargadas para adelante.'
              : 'Todavía no pasó ninguna clase.'}
          </Vacio>
        )
      )}

      {tramos.map((t, i) => (
        <PanelDeMes key={t.mes} mes={mesDeCorte(t.mes, hoy)} cuantas={t.items.length} primero={i === 0}>
          {t.items.map((c) => {
            const cancelada = c.status === 'cancelled';
            return (
              <Fila
                key={c.id}
                principal={<ChipFecha iso={c.date} apagado={cancelada || cual === 'vimos'} />}
                titulo={
                  <span className={cancelada ? 'line-through opacity-60' : undefined}>
                    {cual === 'vimos' ? (c.title ?? c.grupo?.name ?? 'Clase') : (c.grupo?.name ?? 'Clase')}
                  </span>
                }
                detalle={
                  cancelada
                    ? 'cancelada'
                    : cual === 'vimos'
                      ? (c.recap ?? 'tu profe todavía no anotó nada')
                      : lugarDe(c)
                }
                // En las que pasaron la hora ya no dice nada, y el resumen
                // necesita el ancho.
                valor={cual === 'proximas' && c.start_time ? c.start_time.slice(0, 5) : undefined}
                alTocar={() => setAbierta(c)}
              />
            );
          })}
        </PanelDeMes>
      ))}

      {lista.length > limite && (
        <div className="mt-3 flex justify-center">
          <BotonSecundario type="button" onClick={() => setLimite((n) => n + DE_A)}>
            Ver {Math.min(DE_A, lista.length - limite)} más
          </BotonSecundario>
        </div>
      )}

      {abierta && (
        <Hoja titulo={diaLargo(abierta.date)} alCerrar={() => setAbierta(null)}>
          <DetalleClase clase={abierta} />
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
