// ============================================================================
// Mis espacios
//
// Solo se ve cuando el profesor tiene más de uno, o todavía ninguno. Con uno
// solo, la app entra derecho a los grupos.
//
// El caso "ninguno" no es uno solo, son dos: un profesor nuevo registrándose,
// o un alumno que entró por la puerta equivocada. La app se fija cuál es antes
// de ofrecerle nada.
// ============================================================================
import { useState } from 'react';
import type { FormEvent } from 'react';
import { crearEspacio, hoyISO, soyAlumnoDeAlguien, traerClasesDeHoy } from '../datos';
import type { Espacio } from '../datos';
import { laDeAhora } from '../../comun/fechas';
import {
  Marco, Aviso, Vacio, Cargando, useCarga,
  Campo, Texto, Boton, BotonSecundario,
} from '../../comun/ui';
import { Recibidor, Entrada } from '../../comun/Recibidor';
import Salir from './Salir';

export default function Espacios({
  email,
  userId,
  espacios,
  alCrear,
  alElegir,
}: {
  email: string;
  userId: string;
  espacios: Espacio[];
  alCrear: () => void;
  alElegir: (espacio: Espacio) => void;
}) {
  const vacio = espacios.length === 0;
  // Solo hace falta preguntar cuando no hay espacios.
  const alumno = useCarga(
    () => (vacio ? soyAlumnoDeAlguien(userId) : Promise.resolve(false)),
    [userId, vacio],
  );
  // Si falla no se avisa: la lista sirve igual, sólo que sin destacar ninguna.
  const deHoy = useCarga(
    () => traerClasesDeHoy(espacios.map((e) => e.id), hoyISO()),
    [espacios.map((e) => e.id).join()],
  );
  const [creando, setCreando] = useState(false);

  if (vacio) {
    return (
      <Marco
        sinPie
        portada={
          <Recibidor
            titulo="Hola, profe."
            bajada={alumno.datos === false ? 'Empecemos por crear tu espacio.' : undefined}
            correo={email}
            derecha={<Salir sobrePetroleo />}
          />
        }
      >
        {alumno.error && <Aviso>{alumno.error}</Aviso>}
        {alumno.datos === null && !alumno.error && <Cargando />}

        {alumno.datos === true && !creando && (
          <>
            <Vacio>
              Esta es la app del profesor y no tenés ningún espacio a tu nombre.
              Si venís a ver tus clases y tu estado de cuenta como alumno,{' '}
              <a href="/alumno" className="text-acento underline">entrá por acá</a> — es
              la misma cuenta.
            </Vacio>
            <button
              onClick={() => setCreando(true)}
              className="mt-4 text-sm text-tenue underline hover:text-acento"
            >
              Soy profesor y quiero crear mi espacio
            </button>
          </>
        )}

        {alumno.datos === false && !creando && (
          <>
            <Vacio>
              Todavía no tenés un espacio. Un espacio es tu proyecto: adentro van
              tus grupos, tus alumnos y tus cobros. No es la sala donde das clase.
            </Vacio>
            <div className="flex justify-center">
              <Boton onClick={() => setCreando(true)}>Crear mi espacio</Boton>
            </div>
          </>
        )}

        {creando && (
          <FormularioEspacio
            alCerrar={() => setCreando(false)}
            alCrear={() => { setCreando(false); alCrear(); }}
          />
        )}
      </Marco>
    );
  }

  return (
    <Marco
      sinPie
      portada={
        <Recibidor
          titulo="Tus espacios." bajada="Elegí con cuál arrancás."
          correo={email} derecha={<Salir sobrePetroleo />}
        />
      }
    >
      <div className="anim-escalera flex flex-col gap-3">
        {espacios.map((e) => {
          const clase = laDeAhora((deHoy.datos ?? []).filter((c) => c.tenant_id === e.id));
          const cuantas = e.disciplinas.length;
          return (
            <Entrada
              key={e.id}
              nombre={e.name}
              foto={e.avatar_url}
              destacada={clase !== null}
              detalle={clase ? (
                <span className="font-medium text-acento">
                  hoy{clase.start_time ? ` a las ${clase.start_time.slice(0, 5)}` : ''}
                  {clase.grupo ? ` · ${clase.grupo.name}` : ''}
                </span>
              ) : (
                `${cuantas === 0 ? 'sin actividades' : `${cuantas} ${cuantas === 1 ? 'actividad' : 'actividades'}`}`
                + ` · plan ${e.plan === 'trial' ? 'de prueba' : e.plan}`
              )}
              alTocar={() => alElegir(e)}
            />
          );
        })}
      </div>

      <div className="mt-4" />

      {creando ? (
        <FormularioEspacio
          alCerrar={() => setCreando(false)}
          alCrear={() => { setCreando(false); alCrear(); }}
        />
      ) : (
        <BotonSecundario onClick={() => setCreando(true)}>+ Nuevo espacio</BotonSecundario>
      )}
    </Marco>
  );
}

function FormularioEspacio({
  alCerrar,
  alCrear,
}: {
  alCerrar: () => void;
  alCrear: () => void;
}) {
  const [nombre, setNombre] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      await crearEspacio(nombre.trim());
      alCrear();
    } catch (err) {
      setError((err as Error).message);
      setGuardando(false);
    }
  }

  return (
    <form
      onSubmit={guardar}
      className="mt-4 flex flex-col gap-3 rounded-2xl bg-panel p-4"
    >
      <p className="text-tinta">Nuevo espacio</p>

      <Campo etiqueta="Nombre" ayuda="Como le decís a tu proyecto. No es la sala donde das clase.">
        <Texto required value={nombre} onChange={(e) => setNombre(e.target.value)} />
      </Campo>

      {/* Las actividades no se piden acá. Crear el espacio es un paso, y
          marcar seis botones antes de ver nada es un peaje: se eligen después,
          en "Mi escuela", que es donde se editan y donde se ven junto al logo
          y el nombre. */}

      {error && <Aviso>{error}</Aviso>}

      <div className="flex gap-2">
        <Boton type="submit" disabled={guardando}>
          {guardando ? 'Creando…' : 'Crear espacio'}
        </Boton>
        <BotonSecundario type="button" onClick={alCerrar}>Cancelar</BotonSecundario>
      </div>
    </form>
  );
}
