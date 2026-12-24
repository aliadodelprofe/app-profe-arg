// ============================================================================
// Cobros — todo lo que es plata, en un solo lugar.
//
// Antes esto eran tres pantallas en tres lugares distintos: "quién me debe" y
// "pagos por confirmar" colgaban de la lista de grupos, y lo cobrado estaba
// adentro de pagos. Juntarlas fue lo correcto, pero quedaron APILADAS: cinco
// bloques, cada uno con su título y sus tarjetas, uno abajo del otro. Son tres
// preguntas distintas sobre el mismo tema, y leerlas de corrido obligaba a
// recorrer la pantalla entera para encontrar una.
//
// Ahora son tres solapas hermanas, con el número de cada una a la vista:
//
//   PARA CONFIRMAR — lo único que pide una decisión tuya hoy. Mientras no lo
//                    confirmes, el estado de cuenta de ese alumno está mal.
//   QUIÉN TE DEBE  — hay que mirarlo, pero no es de hoy.
//   COBRADO        — el registro. No pide nada, se consulta.
//
// Y la pantalla ABRE EN LA QUE TIENE TRABAJO: si hay transferencias esperando,
// abre ahí; si no, en quién te debe; si no debe nadie, en lo cobrado. El
// profesor no tiene que acordarse de revisar: la app le muestra primero lo que
// está esperando por él.
//
// Los datos cargan una sola vez acá arriba y bajan por props. Antes cada
// sección hacía su propia consulta, así que abrir Cobros disparaba cuatro
// viajes a la base para una pantalla sola.
// ============================================================================
import { useState } from 'react';
import {
  traerCobros, traerDeudas, traerPagosPorConfirmar, traerMediosDePago, traerCargosVencidos,
} from '../datos';
import type { Espacio } from '../datos';
import { Marco, Segmentos, useCarga } from '../../comun/ui';
import PortadaDelEspacio from './PortadaDelEspacio';
import ParaConfirmar from './Pagos';
import QuienDebe from './Deudas';
import Cobrado from './Cobrado';


export type SolapaDeCobros = 'confirmar' | 'deben' | 'cobrado';
type Cual = SolapaDeCobros;

export default function Cobros({
  espacio,
  solapa,
  alVerEscuela,
  alCambiarEspacio,
}: {
  espacio: Espacio;
  // En cuál abrir, si se viene de un lugar que ya eligió.
  solapa?: SolapaDeCobros;
  alVerEscuela: () => void;
  alCambiarEspacio?: () => void;
}) {
  const pagos = useCarga(() => traerPagosPorConfirmar(espacio.id), [espacio.id]);
  const deudas = useCarga(() => traerDeudas(espacio.id), [espacio.id]);
  const cargos = useCarga(() => traerCargosVencidos(espacio.id), [espacio.id]);
  const cobros = useCarga(() => traerCobros(espacio.id), [espacio.id]);
  const medios = useCarga(() => traerMediosDePago(espacio.id), [espacio.id]);

  // null = todavía no elegiste; manda la sugerencia. Así la solapa se acomoda
  // sola cuando llegan los datos, pero deja de moverse apenas tocás una.
  const [elegida, setElegida] = useState<Cual | null>(solapa ?? null);

  // Los que ya se confirmaron o rechazaron se sacan acá y no volviendo a pedir la lista:
  // recargarla hacía desaparecer un instante a los otros que esperan.
  const [resueltos, setResueltos] = useState<string[]>([]);
  const sinResolver = pagos.datos?.filter((p) => !resueltos.includes(p.id)) ?? null;
  const porConfirmar = sinResolver?.length ?? 0;
  const deudores = deudas.datos?.filter((f) => f.saldo > 0).length ?? 0;
  const sugerida: Cual = porConfirmar > 0 ? 'confirmar' : deudores > 0 ? 'deben' : 'cobrado';
  const cual = elegida ?? sugerida;

  // Cargar los datos para transferir se hace en la pestaña Escuela, que es
  // donde vive todo lo que se configura una vez. Pero el agujero se NOTA acá:
  // es en esta pantalla donde el profesor se pregunta por qué no le llega la
  // plata. Así que acá va el aviso, no el formulario.
  const sinMedio = medios.datos !== null && medios.datos.length === 0;

  // Va debajo de la hoja y no arriba de todo: las pestañas tienen que quedar pegadas al
  // encabezado, que es de donde salen.
  const aviso = sinMedio ? (
    <button
      onClick={alVerEscuela}
      type="button"
      className="mt-4 flex w-full items-center gap-4 rounded-2xl bg-acento-suave px-5 py-4 text-left transition active:scale-[0.99]"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-bold leading-snug text-tinta">
          Tus alumnos no saben adónde transferirte
        </span>
        <span className="mt-0.5 block text-sm text-acento">Cargá tu alias o CBU en Mi escuela</span>
      </span>
      <svg
        viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
        aria-hidden="true" className="h-5 w-5 shrink-0 text-acento"
      >
        <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  ) : null;

  return (
    <Marco
      conBarra
      apoya
      portada={
        <PortadaDelEspacio titulo="Cobros" espacio={espacio} alCambiarEspacio={alCambiarEspacio} apoya />
      }
    >
      <Segmentos<Cual>
        valor={cual}
        alElegir={setElegida}
        opciones={[
          // "A confirmar" y no "Para confirmar": con el contador al lado,
          // la etiqueta larga se partia en dos renglones y desalineaba las
          // tres solapas. Dice lo mismo con cuatro letras menos.
          { id: 'confirmar', texto: 'A confirmar', cuantos: porConfirmar, espera: true },
          { id: 'deben', texto: 'Te deben', cuantos: deudores },
          { id: 'cobrado', texto: 'Cobrado' },
        ]}
      />

      {cual === 'confirmar' && (
        <ParaConfirmar
          pagos={sinResolver}
          deudas={deudas.datos}
          error={pagos.error}
          aviso={aviso}
          alResolver={(pagoId) => {
            // Se queda acá, igual que abajo: sin nada más para confirmar saltaría a otra.
            setElegida('confirmar');
            if (pagoId) setResueltos((r) => [...r, pagoId]);
            deudas.recargar();
            cargos.recargar();
            cobros.recargar();
          }}
        />
      )}

      {cual === 'deben' && (
        <QuienDebe
          deudas={deudas.datos}
          cargos={cargos.datos}
          error={deudas.error ?? cargos.error}
          aviso={aviso}
          alAnotar={() => {
            // Se queda en esta solapa: si era el último que debía, la pantalla saltaba
            // a otra y se llevaba el "Anotado" antes de que lo leyera.
            setElegida('deben');
            deudas.recargar();
            cargos.recargar();
            cobros.recargar();
          }}
        />
      )}

      {cual === 'cobrado' && (
        <Cobrado
          cobros={cobros.datos}
          error={cobros.error}
          aviso={aviso}
          alBorrar={() => {
            setElegida('cobrado');
            deudas.recargar();
            cargos.recargar();
            cobros.recargar();
          }}
        />
      )}

    </Marco>
  );
}
