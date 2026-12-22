// ============================================================================
// Mis escuelas (en el código, espacios)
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
  Marco, Aviso, Cargando, useCarga, Hoja,
  Campo, Texto, Boton, BotonSecundario,
} from '../../comun/ui';
import { Acciones } from '../../comun/Formulario';
import { Panel } from '../../comun/Tarjetas';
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
            bajada={alumno.datos === false ? 'Empecemos por crear tu escuela.' : undefined}
            correo={email}
            derecha={<Salir sobrePetroleo />}
          />
        }
      >
        {alumno.error && <Aviso>{alumno.error}</Aviso>}
        {alumno.datos === null && !alumno.error && <Cargando />}

        {/* Puede ser un alumno que tocó la puerta equivocada. */}
        {alumno.datos === true && !creando && (
          <Panel>
            <p className="text-xl font-bold leading-tight tracking-[-0.025em] text-tinta">
              ¿Venís a ver tus clases?
            </p>
            <p className="mt-2 leading-snug text-tenue">
              Esta es la app para dar clases. La de alumno está al lado, y es la misma
              cuenta.
            </p>
            <div className="mt-5 grid gap-2">
              <Boton type="button" onClick={() => { window.location.href = '/alumno'; }}>
                Ir a mis clases
              </Boton>
              <BotonSecundario type="button" onClick={() => setCreando(true)}>
                Doy clases y quiero crear mi escuela
              </BotonSecundario>
            </div>
          </Panel>
        )}

        {/* El formulario directo. Antes había que leer una pantalla y tocar un botón
            para llegar a un solo campo. */}
        {(alumno.datos === false || creando) && (
          <Panel>
            <p className="mb-2 text-xl font-bold leading-tight tracking-[-0.025em] text-tinta">
              Creá tu escuela
            </p>
            <FormularioEscuela
              bajada="Es tu proyecto, aunque des clases por tu cuenta. Adentro van tus grupos, tus alumnos y tus cobros."
              alCerrar={alumno.datos === true ? () => setCreando(false) : undefined}
              alCrear={() => { setCreando(false); alCrear(); }}
            />
          </Panel>
        )}
      </Marco>
    );
  }

  return (
    <Marco
      sinPie
      portada={
        <Recibidor
          titulo="Tus escuelas." bajada="Elegí con cuál arrancás."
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

      <BotonSecundario className="mt-4 w-full" onClick={() => setCreando(true)}>
        Crear otra escuela
      </BotonSecundario>

      {creando && (
        <Hoja titulo="Nueva escuela" alCerrar={() => setCreando(false)}>
          <FormularioEscuela
            alCerrar={() => setCreando(false)}
            alCrear={() => { setCreando(false); alCrear(); }}
          />
        </Hoja>
      )}
    </Marco>
  );
}

function FormularioEscuela({
  bajada,
  alCerrar,
  alCrear,
}: {
  bajada?: string;
  // Sin esto no hay Cancelar: es la primera, y no hay adónde volver.
  alCerrar?: () => void;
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
    <form onSubmit={guardar} className="flex flex-col gap-4">
      {bajada && <p className="leading-snug text-tenue">{bajada}</p>}

      <Campo etiqueta="Cómo se llama" ayuda="El nombre con el que te conocen tus alumnos. No es la sala donde das clase.">
        <Texto
          required value={nombre} placeholder="Yoga con Vale"
          onChange={(e) => setNombre(e.target.value)}
        />
      </Campo>

      {/* Las actividades no se piden acá. Crear la escuela es un paso, y
          marcar seis botones antes de ver nada es un peaje: se eligen después,
          en "Mi escuela", que es donde se editan y donde se ven junto al logo
          y el nombre. */}

      {error && <Aviso>{error}</Aviso>}

      <Acciones
        texto="Crear mi escuela" haciendo="Creando…"
        trabajando={guardando} alCancelar={alCerrar}
      />
    </form>
  );
}
