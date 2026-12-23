// ============================================================================
// App del alumno — vive en /alumno
//
// Igual que la del profesor, arranca separada de la app vieja: entrando por
// /alumno el código de Firebase ni se descarga.
//
// Lo primero que hace después de entrar es mirar si alguien la anotó en un
// curso. No la engancha sola: le pregunta. Quedar anotada es aceptar que esa
// escuela le cobre, y eso no puede pasar en silencio porque coincidió un
// correo.
// ============================================================================
import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { NuevaClave } from '../comun/Clave';
import { LLEGADA } from '../comun/llegada';
import { supabase } from '../lib/supabase';
import { invitacionesPendientes, laFichaQueMeRepresenta, misFichas, resumenDeMisEscuelas, sincronizarMiCorreo } from './datos';
import type { MiFicha, Invitacion, ResumenEscuela } from './datos';
import { Marco, Cargando, Aviso } from '../comun/ui';
import { Recibidor } from '../comun/Recibidor';
import Entrar from './pantallas/Entrar';
import MiEscuela from './pantallas/MiEscuela';
import MisEscuelas from './pantallas/MisEscuelas';
import Invitaciones from './pantallas/Invitaciones';
import SinClases from './pantallas/SinClases';
import { Salir } from '../comun/CerrarSesion';

export default function AppAlumno() {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [cargando, setCargando] = useState(true);
  const [cambiandoClave, setCambiandoClave] = useState(LLEGADA.aCambiarLaClave);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSesion(data.session);
      setCargando(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSesion(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (cargando) return <Marco sinPie><Cargando /></Marco>;
  if (!sesion) return <Entrar />;
  // Antes de dejarlo pasar: vino del correo a elegir una contraseña nueva.
  if (cambiandoClave) {
    return (
      <NuevaClave
        correo={sesion.user.email ?? ''} saludo="Tus clases están acá."
        alTerminar={() => setCambiandoClave(false)}
      />
    );
  }
  return <Adentro key={sesion.user.id} sesion={sesion} />;
}

function Adentro({ sesion }: { sesion: Session }) {
  const [fichas, setFichas] = useState<MiFicha[] | null>(null);
  const [invitaciones, setInvitaciones] = useState<Invitacion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [elegida, setElegida] = useState<string | null>(null);
  const [vuelta, setVuelta] = useState(0);
  // El resumen de cada escuela: solo hace falta cuando hay más de una, así
  // que no se pide antes de saber cuántas hay.
  const [resumenes, setResumenes] = useState<ResumenEscuela[] | null>(null);
  const [errorResumen, setErrorResumen] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    // Primero se pone al día el correo de las fichas y DESPUÉS se las trae.
    // El alumno confirma el correo nuevo desde su casilla, no desde la app, así
    // que cuando vuelve acá el cambio ya pasó y nadie se lo avisó a las fichas
    // (migración 0030). Si eso falla, no es motivo para no mostrarle la app:
    // se sigue igual.
    sincronizarMiCorreo()
      .catch(() => 0)
      .then(() => Promise.all([invitacionesPendientes(), misFichas()]))
      .then(([inv, f]) => {
        if (!vivo) return;
        setInvitaciones(inv);
        setFichas(f);
      })
      .catch((e: Error) => { if (vivo) setError(e.message); });
    return () => { vivo = false; };
  }, [vuelta]);

  useEffect(() => {
    if (!fichas || fichas.length < 2) return;
    let vivo = true;
    setResumenes(null);
    resumenDeMisEscuelas(fichas)
      .then((r) => { if (vivo) setResumenes(r); })
      .catch((e: Error) => { if (vivo) setErrorResumen(e.message); });
    return () => { vivo = false; };
  }, [fichas]);

  const alResponder = () => setVuelta((v) => v + 1);

  // Lo mismo, pero contando si apareció algo: lo usa la pantalla de "Todavía no
  // tenés clases", que si no encuentra nada lo tiene que decir. Un error acá
  // tampoco reemplaza la pantalla: se avisa al lado del botón y se reintenta.
  const buscarDeNuevo = async () => {
    const [inv, f] = await Promise.all([invitacionesPendientes(), misFichas()]);
    setInvitaciones(inv);
    setFichas(f);
    return inv.length > 0 || f.length > 0;
  };

  const correo = sesion.user.email ?? '';

  // Las tres pantallas en las que todavía no se entró a ninguna escuela.
  const recibidor = (titulo: string) => (
    <Recibidor titulo={titulo} correo={correo} derecha={<Salir />} />
  );

  if (error) {
    return (
      <Marco sinPie portada={recibidor('Tus clases.')}>
        <Aviso>{error}</Aviso>
      </Marco>
    );
  }

  if (!fichas) return <Marco sinPie><Cargando /></Marco>;

  // Las invitaciones van primero: hasta contestarlas no hay mucho más que
  // hacer, y son una decisión, no un aviso.
  if (invitaciones.length > 0) {
    return (
      <Marco
        sinPie
        portada={recibidor(
          invitaciones.length === 1
            ? 'Tenés una invitación.'
            : `Tenés ${invitaciones.length} invitaciones.`,
        )}
      >
        <Invitaciones
          invitaciones={invitaciones}
          yo={fichas.length > 0 ? laFichaQueMeRepresenta(fichas) : undefined}
          alResponder={alResponder}
        />
        {fichas.length === 0 && (
          <p className="mt-6 text-center text-sm leading-snug text-tenue">
            Cuando aceptes, acá van a estar tus clases y tu cuenta.
          </p>
        )}
      </Marco>
    );
  }

  // Nadie lo anotó todavía, o lo anotaron con otro correo. La diferencia entre
  // esas dos cosas es invisible desde acá, así que la pantalla dice las dos
  // (ver SinClases).
  //
  // Es un alumno recién llegado, sin nada que mirar todavía, y no hay ninguna
  // escuela compitiendo por la atención: la marca va arriba, en la franja.
  if (fichas.length === 0) {
    return (
      <Marco sinPie portada={recibidor('Todavía no tenés clases.')}>
        <SinClases correo={correo} alBuscar={buscarDeNuevo} />
      </Marco>
    );
  }

  // Con una sola se entra derecho. Con más de una, a la elegida; y si todavía no
  // eligió, a "Mis escuelas". De una a otra se pasa desde el encabezado.
  const actual = fichas.length === 1 ? fichas[0] : fichas.find((f) => f.id === elegida);
  if (actual) {
    return (
      <MiEscuela
        key={actual.id}
        ficha={actual}
        fichas={fichas}
        alCambiarPerfil={alResponder}
        alElegirEscuela={setElegida}
      />
    );
  }

  return (
    <MisEscuelas
      correo={correo}
      fichas={fichas}
      resumenes={resumenes}
      error={errorResumen}
      alElegir={setElegida}
      alCambiarPerfil={alResponder}
    />
  );
}
