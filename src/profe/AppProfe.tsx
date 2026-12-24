// ============================================================================
// App del profesor — vive en /profe
//
// Arranca separada de la app vieja a propósito: entrando por /profe, el
// código de Firebase ni siquiera se descarga, así que no hay forma de tocar
// la base de producción de la comunidad desde acá.
//
// Sobre el "espacio": es la cuenta del profesor, no la sala donde da clase.
// Casi todos van a tener uno solo y para siempre, así que la app no los hace
// elegir de una lista de uno: si hay un solo espacio, se entra derecho a los
// grupos. La pantalla de espacios aparece únicamente cuando hay más de uno
// —una dupla con proyectos separados, o el plan Multi—. El concepto sigue
// existiendo en la base; deja de estorbar arriba.
// ============================================================================
import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { NuevaClave } from '../comun/Clave';
import { LLEGADA } from '../comun/llegada';
import { supabase } from '../lib/supabase';
import { traerEspacios } from './datos';
import type { Espacio, Formato, Grupo, Clase } from './datos';
import {
  Marco, Cargando, Aviso, useCarga,
  Navegacion, IconoHoy, IconoGrupos, IconoCobros, IconoResumen, IconoEscuela,
} from '../comun/ui';
import Ingreso from './pantallas/Ingreso';
import Espacios from './pantallas/Espacios';
import Grupos from './pantallas/Grupos';
import DetalleGrupo from './pantallas/DetalleGrupo';
import Asistencia from './pantallas/Asistencia';
import Hoy from './pantallas/Hoy';
import Cobros from './pantallas/Cobros';
import type { SolapaDeCobros } from './pantallas/Cobros';
import Resumen from './pantallas/Resumen';
import Escuela from './pantallas/Escuela';

export default function AppProfe() {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [cargando, setCargando] = useState(true);
  const [cambiandoClave, setCambiandoClave] = useState(LLEGADA.aCambiarLaClave);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSesion(data.session);
      setCargando(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSesion(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (cargando) return <Marco sinPie><Cargando /></Marco>;
  if (!sesion) return <Ingreso />;
  // Antes de dejarlo pasar: vino del correo a elegir una contraseña nueva.
  if (cambiandoClave) {
    return (
      <NuevaClave
        correo={sesion.user.email ?? ''} saludo="Hola, profe."
        alTerminar={() => setCambiandoClave(false)}
      />
    );
  }

  // La clave fuerza a rearmar todo cuando cambia el usuario: nunca hay que
  // quedar parado en la pantalla de un espacio que ya no es tuyo.
  return <Adentro key={sesion.user.id} sesion={sesion} />;
}

// ============================================================================
// LA ESTRUCTURA
//
// Tres secciones hermanas, siempre visibles: HOY, GRUPOS y COBROS. Antes
// "quién me debe" y "pagos" colgaban de la lista de grupos, así que para ir de
// una a la otra había que volver atrás. Eran hijas de algo con lo que no
// tienen relación.
//
// Adentro de GRUPOS sí hay profundidad, y ahí está bien: grupo → clase →
// asistencia es un camino, no un menú. Esas pantallas conservan su "volver" y
// se quedan sin barra, porque mientras tomás asistencia no querés irte a otro
// lado de un toque sin querer.
// ============================================================================
type Tab = 'hoy' | 'grupos' | 'cobros' | 'resumen' | 'escuela';

type Vista =
  | { pantalla: 'espacios' }
  // `solapa` es sólo de Cobros: en cuál abrir cuando se llega desde Hoy.
  | { pantalla: 'tab'; espacio: Espacio; tab: Tab; solapa?: SolapaDeCobros }
  | { pantalla: 'grupo'; espacio: Espacio; grupo: Grupo }
  // Asistencia se abre desde dos lados —desde Hoy y desde el grupo— así que
  // lleva anotado de dónde vino. Antes volvía siempre al grupo, de modo que
  // entrabas desde Hoy, marcabas asistencia y aparecías en otra pantalla.
  | { pantalla: 'asistencia'; espacio: Espacio; grupo: Grupo; clase: Clase; volverA: Vista }

function Adentro({ sesion }: { sesion: Session }) {
  const espacios = useCarga(traerEspacios, []);
  const [vista, setVista] = useState<Vista | null>(null);
  // La pestaña abierta en Grupos. Ver `Grupos`.
  const [tipoDeGrupo, setTipoDeGrupo] = useState<Formato | null>(null);

  // Con los espacios en la mano, decidir por dónde se entra.
  useEffect(() => {
    if (!espacios.datos || vista) return;
    setVista(
      espacios.datos.length === 1
        ? { pantalla: 'tab', espacio: espacios.datos[0], tab: 'hoy' }
        : { pantalla: 'espacios' },
    );
  }, [espacios.datos, vista]);

  const email = sesion.user.email ?? '';
  const unico = espacios.datos?.length === 1;

  if (espacios.error) return <Marco sinPie><Aviso>{espacios.error}</Aviso></Marco>;
  if (!vista) return <Marco sinPie><Cargando /></Marco>;

  if (vista.pantalla === 'espacios') {
    return (
      <Espacios
        email={email}
        userId={sesion.user.id}
        espacios={espacios.datos ?? []}
        alCrear={espacios.recargar}
        alElegir={(espacio) => setVista({ pantalla: 'tab', espacio, tab: 'hoy' })}
      />
    );
  }

  const volverAEspacios = unico
    ? undefined
    : () => setVista({ pantalla: 'espacios' });

  // ------------------------------------------------- las tres hermanas
  if (vista.pantalla === 'tab') {
    const { espacio, tab } = vista;
    const irA = (t: Tab) => setVista({ pantalla: 'tab', espacio, tab: t });

    return (
      <>
        <Navegacion
          activa={tab}
          alElegir={irA}
          pestanas={[
            { id: 'hoy', texto: 'Hoy', icono: IconoHoy },
            { id: 'grupos', texto: 'Grupos', icono: IconoGrupos },
            { id: 'cobros', texto: 'Cobros', icono: IconoCobros },
            // El resumen va DESPUÉS de Cobros y antes de Escuela. El orden de
            // la barra es el del uso: lo de todos los días primero —hoy, los
            // grupos, la plata— y lo de cada tanto después. Escuela queda
            // última porque es configuración: se toca una vez y no se vuelve.
            { id: 'resumen', texto: 'Resumen', icono: IconoResumen },
            { id: 'escuela', texto: 'Escuela', icono: IconoEscuela },
          ]}
        />
        {tab === 'hoy' && (
          <Hoy
            espacio={espacio}
            alCambiarEspacio={volverAEspacios}
            alVerCobros={(solapa) =>
              setVista({ pantalla: 'tab', espacio, tab: 'cobros', solapa })}
            alTomarAsistencia={(clase) => {
              // La clase trae su grupo entero adentro (ver ClaseDelEspacio en
              // datos.ts). Acá antes se armaba uno falso con id y nombre, y el
              // resto de las columnas viajaba en undefined.
              if (!clase.grupo) return;
              setVista({
                pantalla: 'asistencia',
                espacio,
                grupo: clase.grupo,
                clase,
                volverA: { pantalla: 'tab', espacio, tab: 'hoy' },
              });
            }}
          />
        )}
        {tab === 'grupos' && (
          <Grupos
            espacio={espacio}
            tipo={tipoDeGrupo}
            alCambiarTipo={setTipoDeGrupo}
            alVolver={volverAEspacios}
            alElegir={(grupo) => setVista({ pantalla: 'grupo', espacio, grupo })}
          />
        )}
        {tab === 'cobros' && (
          <Cobros
            espacio={espacio}
            solapa={vista.solapa}
            alVerEscuela={() => irA('escuela')}
            alCambiarEspacio={volverAEspacios}
          />
        )}
        {tab === 'resumen' && (
          <Resumen espacio={espacio} alCambiarEspacio={volverAEspacios} />
        )}
        {tab === 'escuela' && (
          <Escuela
            espacio={espacio}
            // Renombrar cambia el objeto que viaja en la vista: si no se
            // reemplaza acá, el resto de la app sigue mostrando el nombre
            // viejo hasta que se recargue la página.
            alRenombrar={(nuevo) => {
              setVista({ pantalla: 'tab', espacio: nuevo, tab });
              espacios.recargar();
            }}
            alCambiarEspacio={volverAEspacios}
          />
        )}

      </>
    );
  }

  // ------------------------------------- adentro de un grupo: un camino
  if (vista.pantalla === 'grupo') {
    return (
      <DetalleGrupo
        espacio={vista.espacio}
        grupo={vista.grupo}
        alVolver={() => setVista({ pantalla: 'tab', espacio: vista.espacio, tab: 'grupos' })}
        alTomarAsistencia={(clase) =>
          setVista({
            pantalla: 'asistencia',
            espacio: vista.espacio,
            grupo: vista.grupo,
            clase,
            volverA: { pantalla: 'grupo', espacio: vista.espacio, grupo: vista.grupo },
          })
        }
      />
    );
  }

  return (
    <Asistencia
      espacio={vista.espacio}
      grupo={vista.grupo}
      clase={vista.clase}
      alVolver={() => setVista(vista.volverA)}
    />
  );
}
