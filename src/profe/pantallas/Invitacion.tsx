// ============================================================================
// LA INVITACIÓN, LISTA PARA PEGAR
//
// LA APP NO LE MANDA NADA AL ALUMNO. La invitación queda guardada adentro,
// atada al correo con el que lo anotaron, y el alumno la ve recién cuando
// entra con ese correo. Alguien le tiene que avisar, y ese alguien es el
// profe, que ya habla con sus alumnos por WhatsApp.
//
// Por eso el mensaje viene escrito. Y lleva EL CORREO adentro, que es lo que
// más importa: si el alumno entra con otro, encuentra la app vacía y piensa
// que no anda.
//
// SE MUESTRA ENTERO ANTES DE COPIARLO. Lo va a mandar el profe con su nombre:
// nadie manda un texto que no leyó.
//
// La dirección es la pública y no `location.origin`: copiada desde la Mac
// donde se programa, diría "localhost", que en el teléfono del alumno no abre.
// ============================================================================
import { useState } from 'react';
import { Boton } from '../../comun/ui';

const ENTRADA = 'https://tadan.app/alumno';

export type Invitado = { nombre: string; correo: string };   // el nombre puede ir vacío

export default function Invitacion({
  invitado,
  grupo,
}: {
  invitado: Invitado;
  grupo: string;
}) {
  const [estado, setEstado] = useState<'listo' | 'copiado' | 'fallo'>('listo');

  // El correo va solo en su renglón: con un punto pegado atrás, más de uno lo
  // copia con punto y todo.
  const nombre = invitado.nombre.trim().split(/\s+/)[0];
  const mensaje = [
    `¡Hola${nombre ? ` ${nombre}` : ''}! Ya te anoté en ${grupo}.`,
    `Entrá a ${ENTRADA} con este correo:`,
    invitado.correo,
    'Ahí vas a ver tus clases y tu cuenta.',
  ].join('\n');

  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensaje);
      setEstado('copiado');
      setTimeout(() => setEstado('listo'), 2500);
    } catch {
      // Sin https el navegador no deja copiar. El texto está a la vista y se
      // puede seleccionar a mano, así que se dice eso y no "error".
      setEstado('fallo');
    }
  }

  return (
    <div className="rounded-2xl bg-fondo p-4">
      <p className="text-sm leading-snug text-tenue">
        La app no le avisa por su cuenta. Pasale este mensaje para que entre:
      </p>
      <p className="mt-3 select-text whitespace-pre-line break-words rounded-xl border border-linea bg-panel px-3.5 py-3 text-[0.9375rem] leading-relaxed text-tinta">
        {mensaje}
      </p>
      {/* La grilla es para que ocupe todo el ancho: `Boton` no recibe clases. */}
      <div className="mt-3 grid">
        <Boton type="button" onClick={copiar}>
          <span aria-live="polite">
            {estado === 'copiado' ? 'Copiado, ya lo podés pegar' : 'Copiar invitación'}
          </span>
        </Boton>
      </div>
      {estado === 'fallo' && (
        <p className="mt-2 text-sm text-tenue">
          Este navegador no dejó copiarlo. Mantené apretado el mensaje y copialo a mano.
        </p>
      )}
    </div>
  );
}
