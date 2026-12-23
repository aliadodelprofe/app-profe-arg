// ============================================================================
// Todavía no tenés clases.
//
// Es lo primero que ve un alumno que llega antes de que su profe lo anote. O que
// ya está anotado, pero con otro correo: desde acá no se distingue una cosa de
// la otra, así que la pantalla dice las dos, cada una con lo que hay que hacer.
//
// EL CORREO SE COPIA. Es el dato que el alumno le tiene que mandar a su profe, y
// casi siempre por WhatsApp: tipeado a mano, una letra de más y lo anotan con
// un correo que no existe.
//
// SE BUSCA DE NUEVO DESDE ACÁ. El alumno le escribe a su profe, el profe lo
// anota, y esta pantalla seguía diciendo que no hasta que alguien recargaba. En
// el celular, con la app instalada, ni siquiera hay dónde recargar.
// ============================================================================
import { useState } from 'react';
import { Aviso, Boton, CopiarDato } from '../../comun/ui';
import { Panel } from '../../comun/Tarjetas';

export default function SinClases({
  correo,
  alBuscar,
}: {
  correo: string;
  // Dice si encontró algo. Si encontró, esta pantalla ya no se muestra más.
  alBuscar: () => Promise<boolean>;
}) {
  const [buscando, setBuscando] = useState(false);
  const [nada, setNada] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function buscar() {
    setBuscando(true);
    setNada(false);
    setError(null);
    try {
      if (await alBuscar()) return;
      setNada(true);
    } catch (e) {
      setError((e as Error).message);
    }
    setBuscando(false);
  }

  return (
    <Panel>
      <h2 className="text-balance text-xl font-bold leading-tight tracking-[-0.025em] text-tinta">
        Tu profe todavía no te anotó con este correo
      </h2>
      <p className="mt-2 leading-snug text-tenue">Pasáselo, así te anota:</p>

      <div className="mt-2">
        <CopiarDato etiqueta="Tu correo" valor={correo} />
      </div>

      <div className="mt-4 grid">
        <Boton type="button" disabled={buscando} onClick={buscar}>
          {buscando ? 'Buscando…' : 'Ya me anotó, buscar de nuevo'}
        </Boton>
      </div>

      {/* Tiene que decir algo aunque no haya encontrado nada: si la pantalla
          queda igual, parece que el botón no anda. */}
      <div aria-live="polite">
        {nada && (
          <p className="anim-aparecer mt-3 text-sm leading-snug text-tinta">
            Todavía no aparecés. Preguntale con qué correo te anotó.
          </p>
        )}
      </div>
      {error && <div className="mt-3"><Aviso>{error}</Aviso></div>}

      <p className="mt-5 border-t border-linea pt-4 text-sm leading-snug text-tenue">
        ¿Te anotó con otro correo? Tocá Salir y entrá con ese.
      </p>
    </Panel>
  );
}
