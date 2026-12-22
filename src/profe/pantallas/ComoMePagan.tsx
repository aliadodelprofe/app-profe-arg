// ============================================================================
// Cómo te transfieren — los datos que el alumno necesita para pagarte.
//
// Esto no es una preferencia: sin esto, la app le pide al alumno que avise que
// transfirió sin decirle adónde, y el alias sigue viajando por WhatsApp. Por eso
// mientras no hay ninguno se destaca y lo dice; una vez cargado se calla.
//
// Archivar y no borrar: un medio viejo explica transferencias viejas.
// ============================================================================
import { useState } from 'react';
import type { FormEvent } from 'react';
import { crearMedioDePago, editarMedioDePago, archivarMedioDePago } from '../datos';
import type { Espacio, MedioDePago } from '../datos';
import {
  Aviso, Lista, Fila, Hoja, Boton, BotonSecundario, Campo, Texto, Area, claseAccionTenue,
} from '../../comun/ui';
import { Rotulo } from '../../comun/Tarjetas';
import { Acciones, Nota } from '../../comun/Formulario';

export default function ComoMePagan({
  espacio,
  medios,
  alCambiar,
}: {
  espacio: Espacio;
  medios: MedioDePago[];
  alCambiar: () => void;
}) {
  const [hoja, setHoja] = useState<null | MedioDePago | 'nuevo'>(null);

  return (
    <>
      <Rotulo>Cómo te transfieren</Rotulo>

      {medios.length === 0 ? (
        <div className="rounded-2xl bg-acento-suave p-5">
          <p className="font-bold leading-snug text-tinta">
            Tus alumnos no saben adónde transferirte
          </p>
          <p className="mt-1 text-[0.9375rem] leading-snug text-tenue">
            Cargá tu alias o CBU una vez y les va a aparecer en su app, justo arriba del
            botón con el que te avisan que pagaron.
          </p>
          <div className="mt-4 grid">
            <Boton onClick={() => setHoja('nuevo')}>Cargar mis datos</Boton>
          </div>
        </div>
      ) : (
        <>
          <Lista enPanel>
            {medios.map((m) => (
              <Fila
                key={m.id}
                titulo={m.alias ?? m.cbu ?? 'Sin destino'}
                detalle={[m.holder, m.bank].filter(Boolean).join(' · ')}
                alTocar={() => setHoja(m)}
              />
            ))}
          </Lista>
          <div className="mt-3">
            <BotonSecundario type="button" className="w-full" onClick={() => setHoja('nuevo')}>
              Agregar otra cuenta
            </BotonSecundario>
          </div>
        </>
      )}

      {hoja && (
        <Hoja
          titulo={hoja === 'nuevo' ? 'Dónde te transfieren' : 'Corregir los datos'}
          alCerrar={() => setHoja(null)}
        >
          <Formulario
            espacio={espacio}
            medio={hoja === 'nuevo' ? null : hoja}
            alCerrar={() => setHoja(null)}
            alGuardar={() => { setHoja(null); alCambiar(); }}
          />
        </Hoja>
      )}
    </>
  );
}

function Formulario({
  espacio,
  medio,
  alCerrar,
  alGuardar,
}: {
  espacio: Espacio;
  medio: MedioDePago | null;
  alCerrar: () => void;
  alGuardar: () => void;
}) {
  const [holder, setHolder] = useState(medio?.holder ?? '');
  const [alias, setAlias] = useState(medio?.alias ?? '');
  const [cbu, setCbu] = useState(medio?.cbu ?? '');
  const [bank, setBank] = useState(medio?.bank ?? '');
  const [note, setNote] = useState(medio?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [archivando, setArchivando] = useState(false);

  const limpio = (v: string) => (v.trim() === '' ? null : v.trim());

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!alias.trim() && !cbu.trim()) {
      setError('Poné al menos el alias o el CBU: es lo que el alumno va a copiar.');
      return;
    }
    // La base también lo rechaza (migración 0025). Acá se avisa antes y se
    // dice cuántos dígitos tiene, que es lo que el profe necesita para darse
    // cuenta de que se le cortó al copiar.
    if (cbu && cbu.length !== 22) {
      setError(
        `Un CBU o CVU tiene 22 dígitos y ese tiene ${cbu.length}. ` +
        'Fijate si se te cortó al copiarlo.',
      );
      return;
    }
    setGuardando(true);
    setError(null);
    const datos = {
      holder: holder.trim(),
      alias: limpio(alias),
      cbu: limpio(cbu),
      bank: limpio(bank),
      note: limpio(note),
    };
    try {
      if (medio) await editarMedioDePago(medio.id, datos);
      else await crearMedioDePago(espacio.id, datos);
      alGuardar();
    } catch (err) {
      setError((err as Error).message);
      setGuardando(false);
    }
  }

  async function archivar() {
    if (!medio) return;
    setArchivando(true);
    setError(null);
    try {
      await archivarMedioDePago(medio.id);
      alGuardar();
    } catch (err) {
      setError((err as Error).message);
      setArchivando(false);
    }
  }

  return (
    <form onSubmit={guardar} className="flex flex-col gap-4">
      <Nota>Lo ven tus alumnos y nadie más. Con un CBU no se puede sacar plata, sólo ponerla.</Nota>

      <Campo
        etiqueta="A nombre de"
        ayuda="El titular, como figura en el banco. Es lo que ve el alumno al transferir."
      >
        <Texto
          value={holder}
          onChange={(e) => setHolder(e.target.value)}
          placeholder="Tomás Elmore"
          required
        />
      </Campo>

      <Campo etiqueta="Alias">
        <Texto
          value={alias}
          onChange={(e) => setAlias(e.target.value)}
          placeholder="mi.alias.mp"
        />
      </Campo>

      <Campo
        etiqueta="CBU o CVU (opcional)"
        ayuda={
          cbu
            ? `${cbu.length} de 22 dígitos.`
            : 'Con el alias alcanza.'
        }
      >
        <Texto
          value={cbu}
          /* Se le sacan los espacios y guiones al vuelo: los bancos lo
             muestran separado para leerlo, y nadie debería tener que
             limpiarlo a mano después de copiarlo. */
          onChange={(e) => setCbu(e.target.value.replace(/[^0-9]/g, '').slice(0, 22))}
          inputMode="numeric"
          placeholder="0000003100000000000000"
        />
      </Campo>

      <Campo etiqueta="Banco o billetera (opcional)">
        <Texto
          value={bank}
          onChange={(e) => setBank(e.target.value)}
          placeholder="Mercado Pago"
        />
      </Campo>

      <Campo
        etiqueta="Una aclaración para el alumno (opcional)"
      >
        <Area
          value={note} placeholder="Poné tu nombre en el concepto"
          onChange={(e) => setNote(e.target.value)}
        />
      </Campo>

      {error && <Aviso>{error}</Aviso>}

      <Acciones
        texto="Guardar" haciendo="Guardando…" trabajando={guardando}
        deshabilitado={archivando} alCancelar={alCerrar}
      />
      {medio && (
        <button
          type="button" onClick={archivar} disabled={guardando || archivando}
          className={claseAccionTenue + ' self-center'}
        >
          {archivando ? 'Sacando…' : 'Dejar de usar esta cuenta'}
        </button>
      )}
    </form>
  );
}
