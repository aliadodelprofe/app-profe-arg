// ============================================================================
// EL MODO CLARO Y EL OSCURO
//
// Quién elige: la persona. El sistema operativo es solo el valor por omisión
// para quien nunca eligió nada.
//
// Esto vive en su propio archivo, sin React, porque main.tsx lo llama ANTES de
// dibujar la primera pantalla. Si esperara a que un componente se monte, la
// app aparecería un instante en el modo equivocado y después daría un salto
// de color: el parpadeo que delata a una app que no pensó en esto.
// ============================================================================
export type Tema = 'claro' | 'oscuro' | 'sistema';

const LLAVE = 'tema';

export function temaGuardado(): Tema {
  try {
    const v = localStorage.getItem(LLAVE);
    if (v === 'claro' || v === 'oscuro' || v === 'sistema') return v;
  } catch {
    // Navegación privada, almacenamiento bloqueado. No es un error: es que
    // esta persona no tiene preferencia guardada.
  }
  return 'sistema';
}

// ----------------------------------------------------------------------------
// LA BARRA DEL NAVEGADOR, en el celular. Sigue al encabezado de la app: es su celeste
// (`acento-suave`), que acá va escrito porque esto corre antes de que haya estilos.
//
// Era siempre la clara, y en oscuro quedaba una franja casi blanca arriba de una
// pantalla negra. Las pantallas que abren en petróleo la fijan mientras duran, y
// manda eso aunque adentro se cambie de modo.
// ----------------------------------------------------------------------------
const BARRA = { claro: '#ddebf0', oscuro: '#10303b' };
let aplicado: Tema | null = null;
let fija: string | null = null;

const sistemaEnOscuro = () => window.matchMedia('(prefers-color-scheme: dark)');

function pintarBarra(): void {
  if (aplicado === null) return;
  const oscuro = aplicado === 'oscuro' || (aplicado === 'sistema' && sistemaEnOscuro().matches);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', fija ?? (oscuro ? BARRA.oscuro : BARRA.claro));
}

// Con un color queda fija; con null vuelve a seguir al modo.
export function fijarBarra(color: string | null): void {
  fija = color;
  pintarBarra();
}

export function aplicarTema(tema: Tema): void {
  // La primera vez, además, se queda mirando al sistema: hay teléfonos que pasan
  // a oscuro solos a la noche, con la app abierta.
  if (aplicado === null) sistemaEnOscuro().addEventListener('change', pintarBarra);
  aplicado = tema;

  // 'sistema' no escribe el atributo: sin él mandan las reglas de
  // `prefers-color-scheme`, que es exactamente lo que "como el sistema"
  // quiere decir.
  if (tema === 'sistema') delete document.documentElement.dataset.tema;
  else document.documentElement.dataset.tema = tema;

  // Para que el navegador pinte del color correcto lo que no es la página:
  // las barras de scroll, el fondo detrás del rebote en iOS, los controles de
  // un formulario nativo.
  document.documentElement.style.colorScheme =
    tema === 'sistema' ? 'light dark' : tema === 'oscuro' ? 'dark' : 'light';

  pintarBarra();
}

export function guardarTema(tema: Tema): void {
  try {
    localStorage.setItem(LLAVE, tema);
  } catch {
    // Si no se puede guardar, el cambio igual vale para esta sesión.
  }
  aplicarTema(tema);
}
