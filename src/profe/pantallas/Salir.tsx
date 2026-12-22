import { supabase } from '../../lib/supabase';

// `sobrePetroleo` es la del recibidor, que va arriba de la franja de color.
export default function Salir({ sobrePetroleo = false }: { sobrePetroleo?: boolean } = {}) {
  return (
    <button
      onClick={() => supabase.auth.signOut()}
      className={
        'inline-flex min-h-11 items-center rounded-xl px-4 py-2.5 text-sm font-medium transition active:scale-[0.97] '
        + (sobrePetroleo
          ? 'border border-sobre-acento/45 bg-acento text-sobre-acento hover:border-sobre-acento'
          : 'bg-acento-suave text-acento hover:brightness-[0.97]')
      }
    >
      Salir
    </button>
  );
}
