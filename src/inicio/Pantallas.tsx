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
  Avatar, Barritas, Boton, BotonSecundario, ChipFecha, CopiarDato, Dato,
  EnEspera, Etiqueta, Fila, Indicador, Lista, Medidor, Segmentos,
} from '../comun/ui';
import {
  fecha, hoyISO, mesDe, mesEnPalabras, NOMBRE_MES, plata, sumarDias,
} from '../comun/fechas';

const DEL_PROFE = 'Yoga con Vale';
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
    return { clave, valor, etiqueta: clave.slice(5), titulo: mesEnPalabras(clave) };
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
  children,
}: {
  escuela: string;
  titulo?: string;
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
      className="flex h-[35rem] select-none flex-col overflow-hidden rounded-[2.25rem] border-[6px] border-tinta bg-fondo text-left shadow-flota"
    >
      <div className="flex shrink-0 items-center gap-2.5 border-b border-linea bg-panel px-4 pb-3 pt-4">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-tinta text-[0.6875rem] font-bold text-panel">
          {iniciales}
        </span>
        <span className="truncate text-sm font-semibold text-tinta">{escuela}</span>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden px-4 pt-4">
        {titulo && (
          <p className="mb-3 text-2xl font-bold tracking-[-0.03em] text-tinta">{titulo}</p>
        )}
        {children}
      </div>
    </div>
  );
}

const Corte = ({ children }: { children: ReactNode }) => (
  <p className="mb-1 mt-5 border-t border-linea pt-5 text-lg font-bold tracking-[-0.02em] text-tinta">
    {children}
  </p>
);

// ---------------------------------------------------------------- del profe
export function PantallaHoy() {
  return (
    <Telefono escuela={DEL_PROFE} titulo="Hoy">
      <Lista>
        <Fila
          titulo="Yoga principiantes"
          detalle="hoy · 19:00 · Sala Norte"
          valor={
            <span className="rounded-full bg-acento px-3.5 py-1.5 text-sm font-medium text-sobre-acento">
              Asistencia
            </span>
          }
        />
      </Lista>
      <Corte>Te están esperando</Corte>
      <Dato valor={plata(24000)} al="2 transferencias declaradas" tono="espera" alTocar={nada} />
      <Corte>Quién te debe</Corte>
      <Dato valor={plata(36000)} al="2 alumnos" tono="alerta" alTocar={nada} />
    </Telefono>
  );
}

export function PantallaGrupos() {
  return (
    <Telefono escuela={DEL_PROFE} titulo="Grupos">
      <Boton type="button">Nuevo grupo</Boton>
      <div className="mt-3">
        <Lista>
          <Fila
            avatar="Yoga principiantes" titulo="Yoga principiantes"
            detalle="Yoga · martes 19:00 · Sala Norte"
            valor={<Etiqueta>Regular</Etiqueta>}
          />
          <Fila
            avatar="Yoga intermedio" titulo="Yoga intermedio"
            detalle="Yoga · jueves 20:30 · Sala Norte"
            valor={<Etiqueta>Regular</Etiqueta>}
          />
          <Fila
            avatar="Taller respiración" titulo="Taller de respiración"
            detalle="Yoga · sábados 10:00 · cupo 12"
            valor={<Etiqueta>Formación</Etiqueta>}
          />
          <Fila
            avatar="Paula" titulo="Paula, a domicilio"
            detalle="Yoga · viernes 9:00"
            valor={<Etiqueta>Particular</Etiqueta>}
          />
        </Lista>
      </div>
    </Telefono>
  );
}

export function PantallaAsistencia() {
  const gente: [string, string, number][] = [
    ['Lucía Moreno', 'Presente', 24000],
    ['Martín Sosa', 'Ausente', 0],
  ];
  return (
    <Telefono escuela={DEL_PROFE} titulo="Asistencia">
      <p className="mb-1 text-sm text-tenue">2 de 2 marcados</p>
      <ul className="-mx-4 divide-y divide-linea">
        {gente.map(([nombre, marca, debe]) => (
          <li key={nombre} className="px-4 py-3.5">
            <div className="mb-2.5 flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-3">
                <Avatar nombre={nombre} />
                <span className="truncate text-tinta">{nombre}</span>
              </span>
              <span className={debe ? 'shrink-0 text-sm text-alerta' : 'shrink-0 text-sm text-tenue'}>
                {debe ? `debe ${plata(debe)}` : 'al día'}
              </span>
            </div>
            <div className="flex gap-1.5">
              {['Presente', 'Ausente', 'Justificado'].map((e) => (
                <span
                  key={e}
                  className={
                    'rounded-lg border px-2.5 py-1.5 text-sm '
                    + (e === marca
                      ? 'border-acento bg-acento text-sobre-acento'
                      : 'border-linea text-tenue')
                  }
                >
                  {e}
                </span>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <p className="mb-1 mt-4 text-sm text-tenue">Qué se vio en esta clase</p>
      <p className="rounded-xl border border-linea bg-campo px-3.5 py-2.5 leading-snug text-tinta">
        Saludo al sol completo y equilibrio en una pierna. Para casa: respirar en cuatro tiempos.
      </p>
      <div className="mt-3">
        <Boton type="button">Guardar recap</Boton>
      </div>
    </Telefono>
  );
}

// Sin las tres solapas de arriba: en este ancho, más angosto que un teléfono de
// verdad, "A confirmar" se parte en dos. El título dice en cuál de las tres está.
export function PantallaCobros() {
  return (
    <Telefono escuela={DEL_PROFE} titulo="Te deben">
      <Dato valor={plata(36000)} al="2 alumnos deben · 22 al día" tono="alerta" />
      <div className="mt-3">
        <EnEspera titulo={`${plata(24000)} esperando que los confirmes`}>
          De 2 alumnos. Hasta que los confirmes, siguen contando como deuda.
        </EnEspera>
      </div>
      <div className="mt-2">
        <Lista>
          <Fila
            avatar="Lucía Moreno" titulo="Lucía Moreno"
            detalle={
              <>
                <span className="block">debe desde el {fecha(dia(-40))}</span>
                <span className="block">declaró {plata(12000)}</span>
              </>
            }
            valor={<span className="text-alerta">{plata(24000)}</span>}
            alTocar={nada}
          />
          <Fila
            avatar="Nicolás Paz" titulo="Nicolás Paz"
            detalle={
              <>
                <span className="block">debe desde el {fecha(dia(-9))}</span>
                <span className="block">declaró {plata(12000)}</span>
              </>
            }
            valor={<span className="text-alerta">{plata(12000)}</span>}
            alTocar={nada}
          />
        </Lista>
      </div>
    </Telefono>
  );
}

export function PantallaConfirmar() {
  return (
    <Telefono escuela={DEL_PROFE} titulo="A confirmar">
      <Lista>
        {([['Nicolás Paz', -1], ['Lucía Moreno', -2]] as const).map(([nombre, n]) => (
          <Fila
            key={nombre}
            avatar={nombre} titulo={nombre}
            detalle={`transfirió el ${fecha(dia(n))}`}
            valor={plata(12000)}
          >
            <span className="text-sm text-acento underline">ver comprobante</span>
            <div className="mt-3 flex flex-wrap gap-2">
              <Boton type="button">Confirmar {plata(12000)}</Boton>
              <BotonSecundario type="button">Rechazar</BotonSecundario>
            </div>
          </Fila>
        ))}
      </Lista>
    </Telefono>
  );
}

export function PantallaResumen() {
  const este = NOMBRE_MES[Number(mesDe(hoy).slice(5)) - 1];
  const serie = seisMeses([180000, 204000, 228000, 216000, 240000, 264000]);
  const anterior = NOMBRE_MES[Number(serie[4].clave.slice(5)) - 1];
  return (
    <Telefono escuela={DEL_PROFE} titulo="Resumen">
      <Dato valor={plata(264000)} al={`entraron en ${este}`}>
        <p className="mt-2 text-sm text-tenue">
          {plata(24000)} más que en {anterior} (+10%).
        </p>
      </Dato>
      <Barritas datos={serie} elegida={serie[5].clave} />
      <div className="mt-4">
        <Medidor titulo={`De lo que vencía en ${este}`} derecha="88%" porcentaje={88} />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2.5">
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
      valor={cual}
      alElegir={nada}
      opciones={[
        { id: 'proximas', texto: 'Próximas', cuantos: 6 },
        { id: 'vimos', texto: 'Ya vimos', cuantos: 34 },
      ]}
    />
  );
}

export function PantallaProxima() {
  const [, m, d] = dia(2).split('-').map(Number);
  return (
    <Telefono escuela={DEL_ALUMNO}>
      <div className="mb-5 rounded-2xl border border-acento/25 bg-acento-suave px-5 py-4">
        <p className="text-xs uppercase tracking-wide text-acento">Tu próxima clase</p>
        <p className="mt-1 text-xl font-semibold tracking-tight text-tinta">
          {d} de {NOMBRE_MES[m - 1]} · 18:30
        </p>
        <p className="mt-0.5 truncate text-sm text-tenue">Guitarra · Inicial · Estudio Sur</p>
      </div>
      <Solapas cual="proximas" />
      <Lista>
        {[2, 9, 16, 23].map((n) => (
          <Fila
            key={n}
            principal={<ChipFecha iso={dia(n)} />}
            titulo="Guitarra inicial" detalle="Estudio Sur" valor="18:30"
          />
        ))}
      </Lista>
    </Telefono>
  );
}

export function PantallaVimos() {
  const recaps: [number, string, string][] = [
    [-5, 'Cambios de acorde', 'De Sol a Do sin mirar la mano. Practicar lento, con metrónomo.'],
    [-12, 'Rasguido', 'Patrón de abajo y arriba en cuatro tiempos.'],
    [-19, 'Primeros acordes', 'Mi menor, La menor y Do. La posición de los dedos.'],
    [-26, 'Afinar la guitarra', 'De oído y con la app.'],
  ];
  return (
    <Telefono escuela={DEL_ALUMNO}>
      <Solapas cual="vimos" />
      <Lista>
        {recaps.map(([n, titulo, recap]) => (
          <Fila
            key={n}
            principal={<ChipFecha iso={dia(n)} />}
            titulo={titulo} detalle={recap} alTocar={nada}
          />
        ))}
      </Lista>
    </Telefono>
  );
}

export function PantallaCuenta() {
  const vencio = dia(-8);
  return (
    <Telefono escuela={DEL_ALUMNO}>
      <Dato valor={plata(14000)} al="es lo que debés hoy">
        <p className="mt-2 text-sm font-medium text-alerta">
          1 cuota vencida el {fecha(vencio)}
        </p>
        <p className="mt-2 text-sm text-tenue">
          Y {plata(14000)} por las clases que vienen, que todavía no vencieron.
        </p>
      </Dato>
      <div className="mt-4">
        <EnEspera titulo={`Avisaste ${plata(14000)}: tu profe lo está revisando`}>
          Cuando lo confirme, se descuenta de lo que debés.
        </EnEspera>
      </div>
      <div className="mt-3">
        <Lista>
          <Fila
            titulo={`Cuota ${mesEnPalabras(mesDe(vencio))}`}
            detalle={`venció el ${fecha(vencio)}`}
            estado={<Etiqueta tono="alerta">Vencida</Etiqueta>}
            valor={plata(14000)}
          />
        </Lista>
      </div>
    </Telefono>
  );
}

export function PantallaTransferir() {
  return (
    <Telefono escuela={DEL_ALUMNO} titulo="Avisar un pago">
      <div className="rounded-2xl bg-panel p-4">
        <p className="mb-1 text-sm text-tenue">
          Transferile a <span className="text-tinta">Nicolás Ferro</span>
        </p>
        <CopiarDato etiqueta="Alias" valor="musica.con.nico" />
      </div>
      {[
        ['Cuánto', plata(14000)],
        ['Cuándo transferiste', fecha(hoy)],
        ['Comprobante (opcional)', 'comprobante.pdf'],
      ].map(([etiqueta, valor]) => (
        <div key={etiqueta} className="mt-3">
          <p className="mb-1 text-sm text-tenue">{etiqueta}</p>
          <p className="rounded-xl border border-linea bg-campo px-3.5 py-2.5 text-tinta">{valor}</p>
        </div>
      ))}
      <div className="mt-4">
        <Boton type="button">Avisar</Boton>
      </div>
    </Telefono>
  );
}

export function PantallaProgreso() {
  return (
    <Telefono escuela={DEL_ALUMNO}>
      <Dato valor="34" al="clases tomadas" />
      <Barritas datos={seisMeses([5, 6, 4, 6, 7, 6])} />
      <p className="mb-3 mt-6 text-lg font-bold tracking-[-0.02em] text-tinta">Cómo venís</p>
      <div className="grid grid-cols-2 gap-2.5">
        <Indicador valor="89%" al="de las clases que te tocaron" />
        <Indicador valor={38} al="clases hubo en total" />
      </div>
      <p className="mb-1 mt-6 text-lg font-bold tracking-[-0.02em] text-tinta">Qué venís haciendo</p>
      <Medidor titulo="Guitarra" derecha="26 clases" porcentaje={100} />
      <Medidor titulo="Canto" derecha="8 clases" porcentaje={31} />
    </Telefono>
  );
}
