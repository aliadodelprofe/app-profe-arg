// ============================================================================
// LAS PANTALLAS QUE SE VEN EN LA PORTADA
//
// SON LOS COMPONENTES DE VERDAD. `Dato`, `Fila`, `Etiqueta`, `EnEspera` y el
// resto son los mismos que dibujan la app, importados de `comun/ui`. Si mañana
// una fila cambia, cambia acá.
//
// Y EL ARMADO TAMBIÉN TIENE QUE SER EL DE VERDAD. Eso no lo garantiza el
// import: la primera versión usaba piezas reales para mostrar algo que la app
// no hace —una pastilla "Esperando" en una cuota puntual, cuando el pago que
// se avisa no se imputa a ninguna cuota hasta que el profe lo confirma—. Cada
// pantalla de acá copia el orden y las palabras de la suya. Al cambiar una
// pantalla de la app, mirar si su vitrina sigue diciendo la verdad.
//
// LOS DATOS SON INVENTADOS Y CIERRAN ENTRE ELLOS. Los 36.000 que se deben son
// los mismos en Hoy, en Cobros y en el Resumen: alguien los va a comparar.
//
// LAS FECHAS SE CALCULAN DESDE HOY, para que la portada no muestre en marzo
// una deuda "de diciembre".
//
// LAS ESCUELAS NO SON DE BAILE. Es una app para cualquiera que dé clases, y el
// ejemplo que se elige acá es a quién le parece que le habla.
// ============================================================================
import type { ReactNode } from 'react';
import {
  Barritas, Boton, BotonSecundario, ChipFecha, claseOpcion, CopiarDato, Dato, Destacada,
  EnEspera, Etiqueta, Fila, Indicador, Interior, Lista, Medidor, Partes, Segmentos, Subrayadas,
} from '../comun/ui';
import { Elegir } from '../comun/Formulario';
import { Mosaico } from '../comun/Isotipo';
import {
  Avance, claseEnlace, FilaAsistencia, FilaGrupo, IconoComprobante, LaQueToca, MesPlegable, Panel,
  PanelConAvance, PanelDeDisciplinas, PanelDeLista, Rotulo,
  TarjetaPago, TarjetaPlata,
} from '../comun/Tarjetas';
import {
  cuantoFalta, diaYMes, diaYMesCorto, fecha, hoyISO, mesCorto, mesDe, mesDeCorte, mesEnPalabras, NOMBRE_MES, plata, porMes, sumarDias,
} from '../comun/fechas';

const DEL_PROFE = 'Cerámica con Vale';
const DEL_ALUMNO = 'Música con Nico';

const hoy = hoyISO();
const dia = (n: number) => sumarDias(hoy, n);
const nada = () => {};

// Los seis meses que terminan en este, con sus valores.
function seisMeses(valores: number[]) {
  const [a, m] = mesDe(hoy).split('-').map(Number);
  return valores.map((valor, i) => {
    const f = new Date(Date.UTC(a, m - 1 - (valores.length - 1 - i), 1));
    const clave = f.toISOString().slice(0, 7);
    return { clave, valor, etiqueta: mesCorto(clave), titulo: mesEnPalabras(clave) };
  });
}

// ----------------------------------------------------------------------------
// El teléfono. `inert` y no sólo `aria-hidden`: adentro hay botones de verdad,
// y sin eso el que navega con el teclado pasaría por veinte controles que no
// hacen nada. Lo que cada pantalla cuenta está escrito al lado, en texto.
// ----------------------------------------------------------------------------
function Telefono({
  escuela,
  titulo,
  solapas,
  apoya = solapas !== undefined,
  children,
}: {
  escuela: string;
  apoya?: boolean;           // igual que en su pantalla (ver `Portada`)
  titulo?: string;
  solapas?: ReactNode;       // las pestañas de carpeta, pegadas al encabezado
  children: ReactNode;
}) {
  const iniciales = escuela
    .split(' ')
    .filter((p) => p.length > 3)
    .map((p) => p[0])
    .join('');
  return (
    <div
      inert
      aria-hidden="true"
      className="relative flex h-[35rem] select-none flex-col overflow-hidden rounded-[2.25rem] border-[6px] border-tinta bg-fondo text-left shadow-flota"
    >
      {/* El encabezado de la app: celeste, con el mosaico y el título adentro. */}
      <div className="relative shrink-0 px-4">
        <div
          className={'absolute inset-x-0 top-0 overflow-hidden bg-acento-suave ' + (apoya ? '-bottom-32' : 'bottom-0')}
        >
          <Mosaico chico className="text-acento/[0.22]" />
        </div>
        <div className="relative flex h-[3.75rem] items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[26%] bg-tinta text-[0.6875rem] font-bold text-panel">
            {iniciales}
          </span>
          <span className="truncate text-sm font-semibold text-tinta">{escuela}</span>
        </div>
        {titulo && (
          <p className="relative pb-3 pt-1 text-2xl font-bold tracking-[-0.03em] text-tinta">{titulo}</p>
        )}
      </div>
      <div className={'relative min-h-0 flex-1 overflow-hidden px-4 ' + (apoya ? '' : 'pt-4')}>
        {solapas}
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------- las del encabezado
//
// Dos tarjetas sueltas, que van encima de la foto. Son las mismas de Hoy y de "A
// confirmar", sin el teléfono alrededor: con la foto atrás, un teléfono tapaba a la
// persona. `inert`, por lo mismo que en `Telefono`.
export function TarjetaDeHoy() {
  return (
    <div inert aria-hidden="true" className="select-none rounded-2xl text-left shadow-flota">
      <Destacada
        etiqueta="Tu clase de hoy" iso={hoy}
        titulo="Torno inicial" hora="19:00" detalle="Taller Norte"
        accion={{ texto: 'Tomar asistencia', alTocar: nada }}
      />
    </div>
  );
}

export function TarjetaParaConfirmar() {
  return (
    <div inert aria-hidden="true" className="select-none rounded-2xl text-left shadow-flota">
      <PagoDe nombre="Nicolás Paz" n={-1} />
    </div>
  );
}

function PagoDe({ nombre, n }: { nombre: string; n: number }) {
  return (
    <TarjetaPago
      nombre={nombre}
      detalle={`transfirió el ${diaYMesCorto(dia(n), hoy)}`}
      monto={plata(12000)}
      comprobante={<span className={claseEnlace}><IconoComprobante /> Ver comprobante</span>}
      acciones={
        <>
          <Boton type="button">Confirmar {plata(12000)}</Boton>
          <BotonSecundario type="button">Rechazar</BotonSecundario>
        </>
      }
    />
  );
}

// ---------------------------------------------------------------- del profe
export function PantallaHoy() {
  return (
    <Telefono escuela={DEL_PROFE} titulo="Hoy">
      <Destacada
        etiqueta="Tu clase de hoy" iso={hoy}
        titulo="Torno inicial" hora="19:00" detalle="Taller Norte"
        accion={{ texto: 'Tomar asistencia', alTocar: nada }}
      />
      <Rotulo>Te deben</Rotulo>
      <TarjetaPlata
        valor={plata(36000)} al="entre 2 alumnos" tono="alerta" alTocar={nada}
        gente={[
          { id: 'l', nombre: 'Lucía Moreno', valor: plata(24000) },
          { id: 'n', nombre: 'Nicolás Paz', valor: plata(12000) },
        ]}
      />
    </Telefono>
  );
}

// Sin formaciones: con las tres pestañas no entran en este ancho, y la app sólo muestra
// las que tienen algo.
export function PantallaGrupos() {
  return (
    <Telefono escuela={DEL_PROFE} titulo="Grupos">
      <Subrayadas
        valor="regular" alElegir={nada}
        opciones={[
          { id: 'regular', texto: 'Regulares', cuantos: 4 },
          { id: 'private', texto: 'Particulares', cuantos: 1 },
        ]}
      />
      <Lista enPanel>
        <FilaGrupo
          nombre="Torno inicial" dias="mar" hora="19:00" detalle="Cerámica · Taller Norte"
          alumnos={7} cupo={10} alTocar={nada}
        />
        <FilaGrupo
          nombre="Torno intermedio" dias="jue" hora="20:30" detalle="Cerámica · Taller Norte"
          alumnos={8} cupo={8} alTocar={nada}
        />
        <FilaGrupo
          nombre="Modelado a mano" dias="vie" hora="18:00" detalle="Cerámica · Taller Sur"
          alumnos={5} cupo={8} alTocar={nada}
        />
        <FilaGrupo
          nombre="Esmaltes" dias="sáb" hora="10:00" detalle="Cerámica · Taller Sur"
          alumnos={3} cupo={8} alTocar={nada}
        />
      </Lista>
    </Telefono>
  );
}

export function PantallaAsistencia() {
  return (
    <Telefono escuela={DEL_PROFE} titulo="Asistencia">
      <PanelConAvance
        avance={<Avance va="Vinieron 2" listo="Asistencia completa" parte={1} />}
      >
        <FilaAsistencia
          nombre="Lucía Moreno" debe={plata(24000)} estado="vino" alTocar={nada} alJustificar={nada}
        />
        <FilaAsistencia
          nombre="Martín Sosa" debe={null} estado="vino" alTocar={nada} alJustificar={nada}
        />
        <FilaAsistencia
          nombre="Paula Ibáñez" debe={null} estado="falto" alTocar={nada} alJustificar={nada}
        />
      </PanelConAvance>
      <Rotulo>Lo que vimos</Rotulo>
      <Panel>
        <p className="rounded-xl border border-linea bg-campo px-3.5 py-2.5 leading-snug text-tinta">
          Centrar la pella y levantar las paredes parejas. Para la próxima: traer una idea de forma.
        </p>
        <div className="mt-3 grid">
          <Boton type="button">Guardar</Boton>
        </div>
      </Panel>
    </Telefono>
  );
}

// Sin las tres solapas de arriba: en este ancho, más angosto que un teléfono de
// verdad, "A confirmar" se parte en dos. El título dice en cuál de las tres está.
export function PantallaCobros() {
  return (
    <Telefono escuela={DEL_PROFE} titulo="Te deben" apoya>
      <Panel>
        <Dato valor={plata(36000)} al="entre 2 alumnos" tono="alerta" />
        <div className="mt-3">
          <Medidor titulo="Al día" derecha="22 de 24" porcentaje={92} />
        </div>
      </Panel>
      <PanelDeLista titulo="Quiénes">
        <Fila
          avatar="Lucía Moreno" titulo="Lucía Moreno"
          detalle={`desde el ${diaYMesCorto(dia(-40), hoy)}`}
          valor={<span className="text-alerta">{plata(24000)}</span>}
          alTocar={nada}
        />
        <Fila
          avatar="Nicolás Paz" titulo="Nicolás Paz"
          detalle={`desde el ${diaYMesCorto(dia(-9), hoy)}`}
          valor={<span className="text-alerta">{plata(12000)}</span>}
          alTocar={nada}
        />
      </PanelDeLista>
    </Telefono>
  );
}

export function PantallaConfirmar() {
  return (
    <Telefono escuela={DEL_PROFE} titulo="A confirmar" apoya>
      <div className="flex flex-col gap-3">
        {([['Nicolás Paz', -1], ['Lucía Moreno', -2]] as const).map(([nombre, n]) => (
          <PagoDe key={nombre} nombre={nombre} n={n} />
        ))}
      </div>
    </Telefono>
  );
}

// Lo que se abre desde un alumno que debe: el monto ya viene puesto. Es una hoja, y acá
// va en una tarjeta porque atrás no hay nada que tapar.
export function PantallaMePago() {
  return (
    <Telefono escuela={DEL_PROFE} titulo="Me pagó Lucía">
      <Panel>
        <Renglon etiqueta="Cuánto te pagó" ayuda={`Debe ${plata(24000)}. Si te pagó otro monto, cambialo.`}>
          24000
        </Renglon>
        <div className="mt-3"><Renglon etiqueta="Qué día">{fecha(hoy)}</Renglon></div>
        <p className="mb-1.5 mt-3 text-sm text-tenue">Cómo</p>
        <div className="flex flex-wrap gap-2">
          <span className={claseOpcion(true)}>En efectivo</span>
          <span className={claseOpcion(false)}>Por transferencia</span>
        </div>
        <div className="mt-5 grid">
          <Boton type="button">Anotar {plata(24000)}</Boton>
        </div>
      </Panel>
    </Telefono>
  );
}

// Un campo con algo escrito, sin ser un campo.
function Renglon({ etiqueta, ayuda, children }: { etiqueta: string; ayuda?: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-sm text-tenue">{etiqueta}</p>
      <p className="rounded-xl border border-linea bg-campo px-3.5 py-2.5 text-tinta">{children}</p>
      {ayuda && <p className="mt-1.5 text-xs leading-relaxed text-tenue">{ayuda}</p>}
    </div>
  );
}

export function PantallaResumen() {
  const este = NOMBRE_MES[Number(mesDe(hoy).slice(5)) - 1];
  const serie = seisMeses([180000, 204000, 228000, 216000, 240000, 264000]);
  const anterior = NOMBRE_MES[Number(serie[4].clave.slice(5)) - 1];
  return (
    <Telefono escuela={DEL_PROFE} titulo="Resumen">
      <Panel>
        <Dato valor={plata(264000)} al={`entraron en ${este}`}>
          <p className="mt-2 text-sm text-tenue">
            {plata(24000)} más que en {anterior} (+10%).
          </p>
        </Dato>
        <Barritas datos={serie} elegida={serie[5].clave} />
      </Panel>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <Indicador valor={18} al="clases dictadas" />
        <Indicador valor="81%" al="de presentismo" />
        <Indicador valor={24} al="alumnos activos" />
        <Indicador valor="+3 / −1" al="altas y bajas" />
      </div>
    </Telefono>
  );
}

// --------------------------------------------------------------- del alumno
function Solapas({ cual }: { cual: 'proximas' | 'vimos' }) {
  return (
    <Segmentos
      chico
      valor={cual}
      alElegir={nada}
      opciones={[
        { id: 'proximas', texto: 'Próximas', cuantos: 5 },
        { id: 'vimos', texto: 'Ya vimos', cuantos: 34 },
      ]}
    />
  );
}

export function PantallaProxima() {
  const fila = (f: string, fuerte = false) => (
    <Fila
      key={f}
      principal={<ChipFecha iso={f} />}
      titulo={<span className={fuerte ? 'font-bold' : undefined}>Guitarra inicial</span>}
      detalle={fuerte ? 'Guitarra · Estudio Sur' : 'Estudio Sur'}
      valor={<span className={fuerte ? 'font-bold' : undefined}>18:30</span>}
      alTocar={nada}
    />
  );
  return (
    <Telefono escuela={DEL_ALUMNO} solapas={<Solapas cual="proximas" />}>
      <Interior>
        <Partes>
          <LaQueToca titulo="Tu próxima clase" cuando={cuantoFalta(dia(2), hoy)}>
            {fila(dia(2), true)}
          </LaQueToca>
          {porMes([9, 16, 23, 30].map(dia), (f) => f).map((t, i) => (
            <MesPlegable
              key={t.mes} mes={mesDeCorte(t.mes, hoy)} cuantas={t.items.length}
              abiertoAlPrincipio={i === 0}
            >
              {t.items.map((f) => fila(f))}
            </MesPlegable>
          ))}
        </Partes>
      </Interior>
    </Telefono>
  );
}

export function PantallaVimos() {
  const recaps: [string, string][] = [
    ['Cambios de acorde', 'De Sol a Do sin mirar la mano. Practicar lento, con metrónomo.'],
    ['Rasguido', 'Patrón de abajo y arriba en cuatro tiempos.'],
    ['Primeros acordes', 'Mi menor, La menor y Do. La posición de los dedos.'],
    ['Afinar la guitarra', 'De oído y con la app.'],
  ];
  // Las 34 que dice la pestaña, una por semana: los meses cerrados cuentan las suyas. El
  // único abierto es el primero, que nunca tiene más de cuatro.
  const vistas = Array.from({ length: 34 }, (_, i) => ({ dia: dia(-5 - 7 * i), recap: recaps[i] }));
  return (
    <Telefono escuela={DEL_ALUMNO} solapas={<Solapas cual="vimos" />}>
      <Interior>
        <Partes>
          {porMes(vistas, (v) => v.dia).slice(0, 6).map((t, i) => (
            <MesPlegable
              key={t.mes} mes={mesDeCorte(t.mes, hoy)} cuantas={t.items.length}
              abiertoAlPrincipio={i === 0}
            >
              {t.items.map((v) => (
                <Fila
                  key={v.dia}
                  principal={<ChipFecha iso={v.dia} apagado />}
                  titulo={v.recap?.[0]} detalle={v.recap?.[1]} alTocar={nada}
                />
              ))}
            </MesPlegable>
          ))}
        </Partes>
      </Interior>
    </Telefono>
  );
}

// Los precios de la invitación. En la app no viene ninguno marcado; acá sí, para que se
// vea que se elige.
export function PantallaElegir() {
  return (
    <Telefono escuela={DEL_ALUMNO}>
      <Panel>
        <h2 className="text-balance text-xl font-bold leading-tight tracking-[-0.025em] text-tinta">
          Te anotaron en Guitarra inicial
        </h2>
        <p className="mb-4 mt-1.5 text-sm leading-snug text-tenue">
          Hasta que elijas, se te cobra por clase.
        </p>
        <Elegir
          etiqueta="Cómo querés pagar" valor="mes" alElegir={nada}
          opciones={[
            { valor: 'clase', titulo: 'Por clase', detalle: `${plata(4000)} cada clase.` },
            { valor: 'mes', titulo: 'Por mes', detalle: `${plata(14000)} todos los meses.` },
          ]}
        />
        <div className="mt-4 grid">
          <Boton type="button">Pagar así</Boton>
        </div>
      </Panel>
    </Telefono>
  );
}

export function PantallaCuenta() {
  const vencio = dia(-8);
  return (
    <Telefono escuela={DEL_ALUMNO}>
      <Panel>
        <Dato valor={plata(14000)} al="es lo que debés hoy">
          <p className="mt-2 text-sm font-medium text-alerta">
            1 cuota vencida el {fecha(vencio)}
          </p>
          <p className="mt-2 text-sm text-tenue">
            Y {plata(14000)} por las clases que vienen, que todavía no vencieron.
          </p>
        </Dato>
      </Panel>
      <div className="mt-3">
        <EnEspera titulo={`Avisaste ${plata(14000)}: tu profe lo está revisando`}>
          Cuando lo confirme, se descuenta de lo que debés.
        </EnEspera>
      </div>
      <PanelDeLista titulo="Qué te falta pagar">
        <Fila
          titulo={`Cuota ${mesEnPalabras(mesDe(vencio))}`}
          detalle={`venció el ${fecha(vencio)}`}
          estado={<Etiqueta tono="alerta">Vencida</Etiqueta>}
          valor={plata(14000)}
        />
      </PanelDeLista>
    </Telefono>
  );
}

export function PantallaTransferir() {
  return (
    <Telefono escuela={DEL_ALUMNO} titulo="Avisar un pago">
      <Panel>
        <p className="mb-1 text-sm text-tenue">
          Transferile a <span className="text-tinta">Nicolás Ferro</span>
        </p>
        <CopiarDato etiqueta="Alias" valor="musica.con.nico" />
        {[
          ['Cuánto', plata(14000)],
          ['Cuándo transferiste', fecha(hoy)],
          ['Comprobante (opcional)', 'comprobante.pdf'],
        ].map(([etiqueta, valor]) => (
          <div key={etiqueta} className="mt-3"><Renglon etiqueta={etiqueta}>{valor}</Renglon></div>
        ))}
        <div className="mt-4 grid">
          <Boton type="button">Avisar</Boton>
        </div>
      </Panel>
    </Telefono>
  );
}

export function PantallaProgreso() {
  const serie = seisMeses([5, 6, 4, 6, 7, 6]);
  const desde = `desde ${mesEnPalabras(serie[0].clave)}`;
  return (
    <Telefono escuela={DEL_ALUMNO}>
      <Panel>
        <Dato valor="34" al="clases tomadas" />
        <Barritas datos={serie} />
      </Panel>
      <Rotulo>Cómo venís</Rotulo>
      <div className="grid grid-cols-2 gap-2.5">
        <Indicador valor="89%" al="de las clases que te tocaron" />
        <Indicador valor={38} al="clases hubo en total" />
      </div>
      <Rotulo>Lo que llevás hecho</Rotulo>
      <PanelDeDisciplinas
        filas={[
          { nombre: 'Guitarra', cuantas: 26, cuando: `${desde} · la última, el ${diaYMes(dia(-5), hoy)}` },
          { nombre: 'Canto', cuantas: 8, cuando: `${desde} · la última, el ${diaYMes(dia(-6), hoy)}` },
        ]}
      />
    </Telefono>
  );
}
