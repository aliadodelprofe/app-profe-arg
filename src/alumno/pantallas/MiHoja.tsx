// ============================================================================
// Mi perfil, desde el encabezado — la hoja del alumno.
//
// Para cerrar sesión, quien cursa en varias escuelas tenía que salir de la escuela en
// la que estaba y encontrar el perfil del otro lado. Ahora está todo acá: quién sos,
// tus escuelas para pasar de una a otra, el color de la app y la salida.
//
// El título nombra las dos cosas que hay, para que quien buscaba sus escuelas sepa que
// está en el lugar correcto.
// ============================================================================
import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { tambienDoyClases } from '../datos';
import type { MiFicha } from '../datos';
import { Avatar, useCarga } from '../../comun/ui';
import HojaDeCuenta, { Camino, Caminos } from '../../comun/HojaDeCuenta';

export default function MiHoja({
  titulo,
  yo,
  cambio,
  alEditar,
  alCerrar,
}: {
  titulo: string;
  yo: MiFicha;
  // Para pasar de una escuela a otra. No va si cursa en una sola, ni en "Mis escuelas",
  // que ya es esa lista.
  cambio?: {
    fichaActual: string;
    escuelas: MiFicha[];
    alElegir: (fichaId: string | null) => void;   // null: verlas todas
  };
  alEditar: () => void;
  alCerrar: () => void;
}) {
  const [correo, setCorreo] = useState('');
  const doyClases = useCarga(tambienDoyClases, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setCorreo(data.session?.user.email ?? ''));
  }, []);

  return (
    <HojaDeCuenta
      titulo={titulo}
      alSalir={() => supabase.auth.signOut()}
      alCerrar={alCerrar}
      arriba={
        <div className="flex items-center gap-4">
          <Avatar nombre={yo.full_name} foto={yo.avatar_url} tam="medio" />
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold leading-tight tracking-[-0.02em] text-tinta">{yo.full_name}</p>
            <p className="mt-0.5 min-h-5 truncate text-sm text-tenue">{correo}</p>
          </div>
          <button
            type="button" onClick={alEditar}
            className="min-h-9 shrink-0 rounded-full bg-acento-suave px-3.5 text-sm font-semibold text-acento transition hover:brightness-[0.97] active:scale-[0.97]"
          >
            Editar
          </button>
        </div>
      }
      nota={doyClases.datos === false && (
        <>
          ¿También das clases? Con{' '}
          <a href="/profe" className="font-medium text-acento underline">esta misma cuenta</a> podés
          llevar tus grupos y tus cobros.
        </>
      )}
    >
      {cambio && (
        <Caminos titulo="Tus escuelas">
          {cambio.escuelas.map((f) => {
            const nombre = f.escuela?.name ?? 'Escuela';
            return (
              <Camino
                key={f.id}
                titulo={nombre}
                antes={<Avatar nombre={nombre} foto={f.escuela?.avatar_url} tam="chico" escuela />}
                aca={f.id === cambio.fichaActual}
                alTocar={() => cambio.alElegir(f.id)}
              />
            );
          })}
          {/* Sin explicación, para que con tres escuelas "Cerrar sesión" entre sin bajar. */}
          <Camino titulo="Ver todas juntas" alTocar={() => cambio.alElegir(null)} />
        </Caminos>
      )}

      {doyClases.datos === true && (
        <Caminos>
          <Camino titulo="Ir a mi app de profe" alTocar={() => { window.location.href = '/profe'; }} />
        </Caminos>
      )}
    </HojaDeCuenta>
  );
}
