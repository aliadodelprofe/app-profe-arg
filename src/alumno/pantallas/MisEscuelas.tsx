// ============================================================================
// Mis escuelas — para quien cursa con más de un profesor.
//
// Antes esto era un muro: una lista de nombres que te obligaba a elegir antes
// de poder ver nada. Si tenías clase hoy en una y le debías plata a la otra, la
// app no te lo decía hasta que entraras a cada una — o sea que te hacía elegir
// sin darte con qué elegir.
//
// Ahora cada renglón ya contesta las dos preguntas que traen a alguien acá:
// cuándo es mi próxima clase y cómo estoy de plata. Entrar pasa a ser para el
// detalle, no para enterarse.
//
// El perfil se abre desde arriba, con la misma hoja que adentro de cada escuela. Tenía
// una barra abajo con dos opciones, Escuelas y Perfil: una barra entera para un botón.
// ============================================================================
import { useState } from 'react';
import { fecha, hoyISO, plata } from '../formato';
import { diaSemana } from '../../comun/fechas';
import { laFichaQueMeRepresenta } from '../datos';
import type { MiFicha, ResumenEscuela } from '../datos';
import {
  Marco, Aviso, Vacio, Esqueleto, Avatar, Portada,
} from '../../comun/ui';
import { Recibidor, Entrada } from '../../comun/Recibidor';
import Perfil from './Perfil';
import MiHoja from './MiHoja';

export default function MisEscuelas({
  correo,
  fichas,
  resumenes,
  error,
  alElegir,
  alCambiarPerfil,
}: {
  correo: string;
  fichas: MiFicha[];
  resumenes: ResumenEscuela[] | null;
  error: string | null;
  alElegir: (fichaId: string) => void;
  alCambiarPerfil: () => void;
}) {
  const [hojaAbierta, setHojaAbierta] = useState(false);
  const [editando, setEditando] = useState(false);
  const yo = laFichaQueMeRepresenta(fichas);

  if (editando) {
    return (
      <Marco
        portada={
          <Portada
            titulo="Mi perfil"
            volver={{ texto: 'Mis escuelas', alTocar: () => setEditando(false) }}
          />
        }
      >
        <Perfil ficha={yo} alGuardar={alCambiarPerfil} />
      </Marco>
    );
  }

  return (
    <>
      {/* Acá no hay ninguna escuela de por medio: esta pantalla es de Tadán, y
          es la única que el alumno ve por encima de sus profes. */}
      <Marco
        sinPie
        portada={
          <Recibidor
            titulo={`Hola, ${yo.full_name.trim().split(/\s+/)[0]}.`}
            bajada="Elegí a qué escuela entrar."
            correo={correo}
            derecha={
              <button
                type="button" onClick={() => setHojaAbierta(true)}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sobre-acento/45 bg-acento py-1.5 pl-2 pr-3.5 text-sm font-medium text-sobre-acento transition hover:border-sobre-acento active:scale-[0.97]"
              >
                <Avatar nombre={yo.full_name} foto={yo.avatar_url} tam="chico" />
                Mi perfil
              </button>
            }
          />
        }
      >
        {error && <Aviso>{error}</Aviso>}
        {!resumenes && !error && <Esqueleto />}
        {resumenes && resumenes.length === 0 && (
          <Vacio
            pasos={[
              ['Pedile a tu profe que te anote', 'Con el correo con el que entraste.'],
              ['Te va a llegar una invitación', 'La vas a ver acá mismo.'],
              ['Aceptás y listo', 'Ahí aparecen tus clases y tu cuenta.'],
            ]}
          >
            Todavía no tenés ninguna escuela.
          </Vacio>
        )}

        {resumenes && resumenes.length > 0 && (
          <div className="anim-escalera flex flex-col gap-3">
            {resumenes.map((r) => {
              // HOY NO ES UNA FECHA MÁS.
              //
              // Quien cursa en tres escuelas abre esta pantalla con una
              // pregunta sola: ¿hoy tengo que ir a algún lado? Antes se
              // contestaba leyendo tres fechas y comparándolas con la de
              // hoy mentalmente. Ahora la escuela donde hay clase hoy
              // viene con fondo propio y lo dice con todas las letras:
              // "hoy a las 20:30" en vez de "próxima: 12/11/2026".
              const esHoy = r.proxima?.date === hoyISO();
              const hora = r.proxima?.start_time?.slice(0, 5);
              const grupo = r.proxima?.grupo?.name;
              return (
              <Entrada
                key={r.ficha.id}
                nombre={r.ficha.escuela?.name ?? 'Escuela'}
                foto={r.ficha.escuela?.avatar_url}
                destacada={esHoy}
                detalle={
                  !r.proxima
                    ? 'sin clases cargadas'
                    : esHoy
                      ? (
                        <span className="font-medium text-acento">
                          hoy{hora ? ` a las ${hora}` : ''}{grupo ? ` · ${grupo}` : ''}
                        </span>
                      )
                      : (
                        <>
                          {/* El día de la semana dice más que el año, y el grupo va
                              abajo: en un renglón solo se partía en tres. */}
                          <span className="plata block">
                            {diaSemana(r.proxima.date).slice(0, 3)} {fecha(r.proxima.date).slice(0, 5)}
                            {hora ? ` a las ${hora}` : ''}
                          </span>
                          {grupo}
                        </>
                      )
                }
                valor={
                  r.debe > 0 ? (
                    <span className="text-alerta">{plata(r.debe)}</span>
                  ) : r.aFavor > 0 ? (
                    // Verde, no acento: tener plata a favor es un estado
                    // bueno, igual que estar al dia. El acento es la marca
                    // y las acciones, no un estado de cuenta. En "Mi
                    // escuela" este mismo saldo ya se pintaba con `ok`.
                    <span className="text-ok">{plata(r.aFavor)}</span>
                  ) : (
                    <span className="text-tenue">al día</span>
                  )
                }
                bajoValor={r.debe > 0 ? 'debés' : r.aFavor > 0 ? 'a favor' : undefined}
                alTocar={() => alElegir(r.ficha.id)}
              />
              );
            })}
          </div>
        )}
      </Marco>

      {hojaAbierta && (
        <MiHoja
          titulo="Mi perfil"
          yo={yo}
          alEditar={() => { setHojaAbierta(false); setEditando(true); window.scrollTo(0, 0); }}
          alCerrar={() => setHojaAbierta(false)}
        />
      )}
    </>
  );
}
