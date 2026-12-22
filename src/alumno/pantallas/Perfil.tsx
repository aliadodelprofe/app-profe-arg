// ============================================================================
// PERFIL — vos, no tu escuela.
//
// Se llega desde el encabezado de cualquier escuela, con "Editar", y también es una
// pestaña de "Mis escuelas". La ficha es por escuela, pero el nombre y la foto son de
// la persona, y actualizar_mi_ficha (migración 0023) las cambia todas de una.
//
// Acá NO va el nombre de la escuela. Nombrar una sola hacía pensar que se
// estaba editando esa. Dónde estás parado lo dice el encabezado, que es donde
// además se cambia.
// ============================================================================
import { useEffect, useState } from 'react';
import { fotoDeGoogle, tambienDoyClases } from '../datos';
import type { MiFicha } from '../datos';
import { BotonSecundario, useCarga, SelectorDeTema } from '../../comun/ui';
import { Panel, Rotulo } from '../../comun/Tarjetas';
import { supabase } from '../../lib/supabase';
import MiPerfil from './MiPerfil';
import MiAcceso from './MiAcceso';
import Salir from './Salir';

export default function Perfil({
  ficha,
  soloDatos = false,
  alGuardar,
}: {
  ficha: MiFicha;
  // Viniendo de la hoja del encabezado, el tema y la salida ya estaban ahí.
  soloDatos?: boolean;
  alGuardar: () => void;
}) {
  const [fotoGoogle, setFotoGoogle] = useState<string | null>(null);
  const [correo, setCorreo] = useState<string | null>(null);
  // Si además da clases, se le ofrece el otro lado de la app. Es la misma
  // cuenta: nadie debería necesitar dos correos para tomar y dar clases.
  const doyClases = useCarga(tambienDoyClases, []);

  // La foto que Google ya tiene, para poder ofrecerla con un toque.
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) return;
      setFotoGoogle(fotoDeGoogle(data.user));
      setCorreo(data.user.email ?? null);
    });
  }, []);

  return (
    <>
      <Panel>
        <MiPerfil ficha={ficha} fotoSugerida={fotoGoogle} alGuardar={alGuardar} />
      </Panel>

      {correo && <MiAcceso correo={correo} />}

      {!soloDatos && (
        <>
          <Rotulo>Preferencias</Rotulo>
          <Panel>
            <SelectorDeTema />
          </Panel>

          {/* "Tu cuenta" y no "Mi cuenta": así se llama la pestaña de la plata. */}
          <Rotulo>Tu cuenta</Rotulo>
          <Panel>
            <p className="text-[0.9375rem] leading-relaxed text-tenue">
              {doyClases.datos === true ? (
                'También das clases. Es la misma cuenta de los dos lados.'
              ) : (
                <>
                  ¿Vos también das clases? Podés usar{' '}
                  <a href="/profe" className="font-medium text-acento underline">esta misma cuenta</a> para
                  llevar tus grupos y tus cobros. No hace falta otro correo.
                </>
              )}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {doyClases.datos === true && (
                <BotonSecundario
                  type="button"
                  onClick={() => { window.location.href = '/profe'; }}
                >
                  Ir a mi app de profe
                </BotonSecundario>
              )}
              <Salir />
            </div>
          </Panel>
        </>
      )}
    </>
  );
}
