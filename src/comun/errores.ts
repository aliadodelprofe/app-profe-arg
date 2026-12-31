// ============================================================================
// LOS ERRORES DE LA BASE, EN CASTELLANO
//
// Hay tres clases de error y cada una se dice distinto:
//
//   · LO QUE DICE LA APP A PROPÓSITO. Las funciones de la base contestan en
//     castellano ("Ese pago ya estaba confirmado"). Se muestra tal cual.
//   · LO QUE LE PASA A LA PERSONA: se cortó internet, se le venció la sesión, el
//     archivo pesa de más. Tiene arreglo, así que se dice cuál.
//   · LO QUE ES NUESTRO. Llega en inglés ("new row violates row-level security
//     policy") y no hay nada que la persona pueda hacer con eso: se le dice que falló
//     y el original va a la consola, para el que lo tenga que arreglar.
//
// SE MIRA EL CÓDIGO Y NO EL TEXTO, igual que en erroresDeCuenta. La excepción es la
// falta de internet, que no trae código: el pedido nunca llegó.
// ============================================================================
export const SIN_INTERNET = 'No pudimos conectarnos. Revisá tu conexión a internet y volvé a intentarlo.';
export const FALLO_NUESTRO = 'Algo falló de nuestro lado. Probá de nuevo en un rato.';
export const SESION_VENCIDA = 'Tu sesión venció. Volvé a entrar.';

const YA_NO_ESTA = 'Eso ya no está disponible. Volvé atrás y probá de nuevo.';

// Lo que devuelven la base y el depósito de archivos. `statusCode` es del segundo.
type ErrorDeDatos = { message: string; code?: string; statusCode?: string };

const POR_CODIGO: Record<string, string> = {
  PGRST301: SESION_VENCIDA,
  PGRST303: SESION_VENCIDA,
  PGRST116: YA_NO_ESTA,                 // se pidió uno y no vino ninguno
  '23505': 'Eso ya estaba cargado.',
  '42501': 'No tenés permiso para hacer eso.',
  '57014': 'Está tardando más de lo normal. Probá de nuevo en un rato.',
  '413': 'Ese archivo pesa demasiado. Probá con uno más chico.',
  '415': 'Ese archivo no se puede subir. Probá con una foto o un PDF.',
};

// Cada navegador lo dice a su manera: Chrome, Safari y Firefox.
const SIN_CONEXION = /failed to fetch|load failed|networkerror/i;

export function errorDeDatos(error: ErrorDeDatos): string {
  if (SIN_CONEXION.test(error.message)) return SIN_INTERNET;

  // `raise exception` de nuestras funciones.
  if (error.code === 'P0001') {
    const dicho = error.message.trim();
    if (/estar logueado/i.test(dicho)) return SESION_VENCIDA;
    if (/no existe/i.test(dicho)) return YA_NO_ESTA;
    // Estas dos son para el que programa: nadie que use la app puede provocarlas.
    if (!/secretos|desconocida/i.test(dicho)) return /[.!?]$/.test(dicho) ? dicho : `${dicho}.`;
  }

  const conocido = POR_CODIGO[error.code ?? ''] ?? POR_CODIGO[error.statusCode ?? ''];
  if (conocido) return conocido;

  console.error('Error de la base sin traducir:', error.code ?? error.statusCode, error.message);
  return FALLO_NUESTRO;
}
