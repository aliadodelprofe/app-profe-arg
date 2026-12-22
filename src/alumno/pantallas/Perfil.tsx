// ============================================================================
// PERFIL — vos, no tu escuela.
//
// Se llega desde el encabezado, con "Editar". El tema, la otra app y cerrar sesión no
// están acá: están en la hoja de la que se viene (MiHoja.tsx). La ficha es por escuela, pero el nombre y la foto son de
// la persona, y actualizar_mi_ficha (migración 0023) las cambia todas de una.
//
// Acá NO va el nombre de la escuela. Nombrar una sola hacía pensar que se
// estaba editando esa. Dónde estás parado lo dice el encabezado, que es donde
// además se cambia.
// ============================================================================
import { useEffect, useState } from 'react';
import { fotoDeGoogle } from '../datos';
import type { MiFicha } from '../datos';
import { Panel } from '../../comun/Tarjetas';
import { supabase } from '../../lib/supabase';
import MiPerfil from './MiPerfil';
import MiAcceso from './MiAcceso';

export default function Perfil({
  ficha,
  alGuardar,
}: {
  ficha: MiFicha;
  alGuardar: () => void;
}) {
  const [fotoGoogle, setFotoGoogle] = useState<string | null>(null);
  const [correo, setCorreo] = useState<string | null>(null);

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
    </>
  );
}
