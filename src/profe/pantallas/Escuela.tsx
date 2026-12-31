// ============================================================================
// Mi escuela — la última pestaña.
//
// Dos cosas: cómo te ven tus alumnos y adónde te transfieren. Se cargan una vez y casi
// no se vuelven a tocar, así que se MUESTRAN, y lo que se edita se abre aparte. Era un
// formulario abierto de par en par, con el botón de guardar al fondo, y cada vez que se
// entraba a mirar el alias parecía que había algo por completar.
//
// Lo de la persona —el tema, la sesión— está en MiCuenta.tsx.
// ============================================================================
import { useState } from 'react';
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import {
  editarEspacio, traerMediosDePago, subirLogo, LOGO_MAX_MB,
  traerDisciplinas, guardarDisciplinas,
} from '../datos';
import type { Espacio, ActividadDelEspacio, Catalogo, Disciplina } from '../datos';
import {
  Marco, Aviso, Campo, Texto, BotonSecundario,
  Esqueleto, useCarga, Avatar, Hoja, claseOpcion, claseAccionTenue,
} from '../../comun/ui';
import { Acciones, Pregunta } from '../../comun/Formulario';
import ComoMePagan from './ComoMePagan';
import Recorte from '../../comun/Recorte';
import { Panel, Rotulo } from '../../comun/Tarjetas';
import PortadaDelEspacio from './PortadaDelEspacio';

export default function Escuela({
  espacio,
  alRenombrar,
  alCambiarEspacio,
}: {
  espacio: Espacio;
  alRenombrar: (nuevo: Espacio) => void;
  // Solo viene cuando el profesor tiene más de un espacio.
  alCambiarEspacio?: () => void;
}) {
  const medios = useCarga(() => traerMediosDePago(espacio.id), [espacio.id]);

  return (
    <Marco
      conBarra
      portada={
        <PortadaDelEspacio titulo="Mi escuela" espacio={espacio} alCambiarEspacio={alCambiarEspacio} />
      }
    >
      <ComoTeVen espacio={espacio} alCambiar={alRenombrar} />

      {medios.error && <Aviso>{medios.error}</Aviso>}
      {!medios.datos && !medios.error && <Esqueleto />}
      {medios.datos && (
        <ComoMePagan
          espacio={espacio}
          medios={medios.datos}
          alCambiar={medios.recargar}
        />
      )}
    </Marco>
  );
}

// ----------------------------------------------------------------------------
// CÓMO TE VEN
//
// La tarjeta es lo mismo que ve el alumno arriba de todo en su app: el logo, el nombre
// y qué enseñás. Lo que hay que arreglar salta solo.
//
// Lo que se está editando vive acá y no adentro de la hoja, porque el recortador del
// logo ocupa el lugar de esa hoja mientras se usa: al volver, lo escrito sigue ahí.
//
// Sólo lo puede cambiar quien creó la escuela: la política que lo permite (migración
// 0002) mira my_owned_tenant_ids() y no la membresía. Si lo intenta otro, la base
// devuelve cero filas y el formulario lo dice con todas las letras.
// ----------------------------------------------------------------------------
function ComoTeVen({
  espacio,
  alCambiar,
}: {
  espacio: Espacio;
  alCambiar: (nuevo: Espacio) => void;
}) {
  const catalogo = useCarga(() => traerDisciplinas(), []);
  const [editando, setEditando] = useState(false);
  const [nombre, setNombre] = useState(espacio.name);
  const [elegidas, setElegidas] = useState<ActividadDelEspacio[]>(espacio.disciplinas);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [aRecortar, setARecortar] = useState<File | null>(null);

  // En el orden del catálogo, que es el que ve el alumno.
  const ensena = (catalogo.datos?.disciplinas ?? [])
    .flatMap((d) => {
      const a = espacio.disciplinas.find((x) => x.slug === d.slug);
      return a ? [d.name + (a.nota ? ` ${a.nota}` : '')] : [];
    })
    .join(' · ');

  const mismas =
    elegidas.length === espacio.disciplinas.length
    && elegidas.every((a) => espacio.disciplinas.some(
      (b) => b.slug === a.slug && (b.nota ?? '') === (a.nota ?? ''),
    ));

  function abrir() {
    setNombre(espacio.name);
    setElegidas(espacio.disciplinas);
    setError(null);
    setEditando(true);
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!nombre.trim()) {
      setError('La escuela necesita un nombre: es lo que ven tus alumnos.');
      return;
    }
    if (nombre.trim() === espacio.name && mismas) { setEditando(false); return; }
    setGuardando(true);
    setError(null);
    try {
      // Las actividades primero: así lo que vuelve de editarEspacio ya las trae puestas
      // y la pantalla no muestra un estado viejo por un segundo.
      if (!mismas) await guardarDisciplinas(espacio.id, elegidas);
      alCambiar(await editarEspacio(espacio.id, { name: nombre.trim() }));
      setEditando(false);
    } catch (err) {
      const msg = (err as Error).message;
      setError(
        /no rows|0 rows|multiple/i.test(msg)
          ? 'Sólo quien creó la escuela puede cambiarle el nombre.'
          : msg,
      );
    }
    setGuardando(false);
  }

  // El logo se guarda en el acto: elegir la imagen y acomodarla ya es confirmar.
  async function ponerLogo(recortada: Blob | null) {
    setARecortar(null);
    setSubiendo(true);
    setError(null);
    try {
      const url = recortada ? await subirLogo(espacio.id, recortada) : null;
      alCambiar(await editarEspacio(espacio.id, { avatar_url: url }));
    } catch (err) {
      setError((err as Error).message);
    }
    setSubiendo(false);
  }

  return (
    <>
      <Rotulo primero>Cómo te ven tus alumnos</Rotulo>
      <Panel>
        <div className="flex items-center gap-4">
          <Avatar nombre={espacio.name} foto={espacio.avatar_url} tam="grande" escuela />
          <div className="min-w-0 flex-1">
            <p className="text-pretty text-2xl font-bold leading-tight tracking-[-0.03em] text-tinta">
              {espacio.name}
            </p>
            {catalogo.datos && (
              <p className="mt-1 leading-snug text-tenue">{ensena || 'Falta decir qué enseñás'}</p>
            )}
          </div>
        </div>
        {/* Dice qué hay adentro. Decía "Editar" a secas, y no se entendía que ahí estaba
            todo lo de la escuela. */}
        <BotonSecundario type="button" className="mt-5 w-full" onClick={abrir}>
          Editar logo, nombre y qué enseñás
        </BotonSecundario>
      </Panel>

      {editando && !aRecortar && (
        <Hoja titulo="Editar mi escuela" alCerrar={() => setEditando(false)}>
          <form onSubmit={guardar} className="flex flex-col gap-6">
            <Logo
              espacio={espacio}
              subiendo={subiendo}
              alElegir={(f) => { setError(null); setARecortar(f); }}
              alSacar={() => void ponerLogo(null)}
              alFallar={setError}
            />

            <Campo etiqueta="Nombre">
              <Texto
                value={nombre} required placeholder="Yoga con Vale"
                onChange={(e) => setNombre(e.target.value)}
              />
            </Campo>

            <Pregunta etiqueta="Qué enseñás">
              {catalogo.error && <Aviso>{catalogo.error}</Aviso>}
              {!catalogo.datos && !catalogo.error && <p className="text-sm text-tenue">Buscando…</p>}
              {catalogo.datos && (
                <Actividades catalogo={catalogo.datos} elegidas={elegidas} alCambiar={setElegidas} />
              )}
            </Pregunta>

            <div>
              {error && <div className="mb-3"><Aviso>{error}</Aviso></div>}
              <Acciones
                texto="Guardar" haciendo="Guardando…" trabajando={guardando}
                deshabilitado={subiendo} alCancelar={() => setEditando(false)}
              />
            </div>
          </form>
        </Hoja>
      )}

      {aRecortar && (
        <Hoja titulo="Acomodá el logo" alCerrar={() => setARecortar(null)}>
          <Recorte
            archivo={aRecortar}
            escuela
            alCancelar={() => setARecortar(null)}
            alRecortar={(b) => void ponerLogo(b)}
          />
        </Hoja>
      )}
    </>
  );
}

// ----------------------------------------------------------------------------
// El logo. Sin imagen van las iniciales sobre un color sacado del nombre, así que una
// escuela sin logo ya se distingue de otra.
// ----------------------------------------------------------------------------
function Logo({
  espacio,
  subiendo,
  alElegir,
  alSacar,
  alFallar,
}: {
  espacio: Espacio;
  subiendo: boolean;
  alElegir: (archivo: File) => void;
  alSacar: () => void;
  alFallar: (mensaje: string) => void;
}) {
  return (
    <div className="flex items-center gap-4">
      <Avatar nombre={espacio.name} foto={espacio.avatar_url} tam="grande" escuela />
      <div className="flex flex-wrap items-center gap-1">
        {/* No va adentro de <Campo>: envuelve en un <label>, y un input de archivo
            adentro de su propio label recibe dos clics y se cierra solo. */}
        <label className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-full bg-acento-suave px-3.5 py-1.5 text-sm font-semibold text-acento transition hover:brightness-[0.97] active:scale-[0.97]">
          {subiendo ? 'Guardando…' : espacio.avatar_url ? 'Cambiar el logo' : 'Subir un logo'}
          <input
            type="file" accept="image/*" className="hidden" disabled={subiendo}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              if (f.size > LOGO_MAX_MB * 1024 * 1024) {
                alFallar(`La imagen pesa más de ${LOGO_MAX_MB} MB. Probá con otra.`);
                return;
              }
              alElegir(f);
            }}
          />
        </label>
        {espacio.avatar_url && (
          <button type="button" onClick={alSacar} disabled={subiendo} className={claseAccionTenue}>
            Sacar
          </button>
        )}
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------
// QUÉ ENSEÑÁS
//
// Arriba lo elegido, cada una con su estilo al lado. "Bachata Influence" no es una
// actividad distinta de "Bachata": es bachata con un estilo. La actividad es del
// catálogo, la misma para todos, y el estilo es del profe, con sus palabras.
//
// Abajo el catálogo, que son más de cien. Quien ya sabe qué da, escribe "tae" y aparece
// Taekwondo. Quien no sabe qué hay, abre la familia que le suena. Arrancan TODAS
// cerradas: antes se abrían las que tenían algo elegido, y lo elegido se veía dos veces.
// ----------------------------------------------------------------------------

// Para buscar. Nadie escribe "música" con tilde en el buscador de una app, y
// hacerle escribir "Taekwondo" tal cual para encontrarlo es perder al que lo
// escribió sin la k.
function sinTildes(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function Actividades({
  catalogo,
  elegidas,
  alCambiar,
}: {
  catalogo: Catalogo;
  elegidas: ActividadDelEspacio[];
  alCambiar: Dispatch<SetStateAction<ActividadDelEspacio[]>>;
}) {
  const [busqueda, setBusqueda] = useState('');
  const [abiertos, setAbiertos] = useState<string[]>([]);

  const alterna = (slug: string) =>
    alCambiar((xs) =>
      xs.some((x) => x.slug === slug)
        ? xs.filter((x) => x.slug !== slug)
        : [...xs, { slug, nota: null }],
    );

  const Boton_ = (d: Disciplina) => {
    const puesta = elegidas.some((x) => x.slug === d.slug);
    return (
      <button
        key={d.slug}
        type="button"
        aria-pressed={puesta}
        onClick={() => alterna(d.slug)}
        className={claseOpcion(puesta)}
      >
        {d.name}
      </button>
    );
  };

  const q = sinTildes(busqueda.trim());
  const encontradas = q
    ? catalogo.disciplinas.filter((d) => sinTildes(d.name).includes(q))
    : [];

  return (
    <div className="flex flex-col gap-3">
      {elegidas.length > 0 && (
        <ul className="divide-y divide-linea rounded-xl border border-linea">
          {elegidas.map((a) => {
            const nombre = catalogo.disciplinas.find((d) => d.slug === a.slug)?.name ?? a.slug;
            return (
              <li key={a.slug} className="flex items-center gap-2 py-2 pl-3.5 pr-2">
                <span className="w-24 shrink-0 font-medium leading-snug text-tinta">{nombre}</span>
                <Texto
                  value={a.nota ?? ''} maxLength={40} placeholder="Detalle (opcional)"
                  aria-label={`Detalle de ${nombre}`}
                  onChange={(e) =>
                    alCambiar((xs) => xs.map((x) =>
                      x.slug === a.slug ? { ...x, nota: e.target.value } : x,
                    ))}
                />
                <button
                  type="button" onClick={() => alterna(a.slug)} aria-label={`Sacar ${nombre}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xl leading-none text-tenue transition hover:bg-acento-suave hover:text-tinta"
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Texto
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder={elegidas.length > 0 ? 'Buscar otra actividad…' : 'Buscar una actividad…'}
      />

      {q ? (
        encontradas.length > 0 ? (
          <div className="flex flex-wrap gap-2">{encontradas.map(Boton_)}</div>
        ) : (
          // Con el botón ahí mismo: "Otra" está al final de la lista, que buscando no se ve.
          <div className="flex flex-col items-start gap-2">
            <p className="text-sm text-tenue">
              No encontramos "{busqueda.trim()}". Marcá "Otra" y escribilo en el detalle.
            </p>
            {catalogo.disciplinas.filter((d) => d.slug === 'otra').map(Boton_)}
          </div>
        )
      ) : (
        <div className="divide-y divide-linea overflow-hidden rounded-xl border border-linea">
          {catalogo.grupos.map((g) => {
            const suyas = catalogo.disciplinas.filter((d) => d.grupo === g.slug);
            if (suyas.length === 0) return null;
            const abierto = abiertos.includes(g.slug);
            const cuantas = suyas.filter(
              (d) => elegidas.some((x) => x.slug === d.slug),
            ).length;
            return (
              <div key={g.slug}>
                <button
                  type="button"
                  aria-expanded={abierto}
                  onClick={() =>
                    setAbiertos((xs) =>
                      abierto ? xs.filter((x) => x !== g.slug) : [...xs, g.slug],
                    )
                  }
                  className="flex min-h-12 w-full items-center justify-between gap-3 px-3.5 text-left text-sm font-medium text-tinta transition hover:bg-acento-suave/40"
                >
                  <span className="flex items-center gap-2">
                    {g.name}
                    {cuantas > 0 && (
                      <span className="rounded-full bg-acento-suave px-2 py-0.5 text-xs font-semibold text-acento">
                        {cuantas}
                      </span>
                    )}
                  </span>
                  <span aria-hidden className="text-lg leading-none text-tenue">
                    {abierto ? '−' : '+'}
                  </span>
                </button>
                {abierto && (
                  <div className="flex flex-wrap gap-2 px-3.5 pb-3.5">{suyas.map(Boton_)}</div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
