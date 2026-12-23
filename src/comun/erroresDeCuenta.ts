// ============================================================================
// LOS ERRORES DE LA CUENTA, EN CASTELLANO
//
// Supabase contesta en inglés: "Invalid login credentials". A alguien que sólo
// quería ver cuándo es su clase, eso le dice que se rompió algo.
//
// SE MIRA EL CÓDIGO Y NO EL TEXTO. El texto lo pueden reescribir en cualquier
// actualización sin avisar; el código es parte del contrato.
//
// CADA MENSAJE DICE QUÉ HACER, no sólo qué pasó. Y el de la contraseña nombra a
// Google a propósito: quien creó la cuenta con ese botón nunca tuvo contraseña,
// y puede estar probando diez veces una que no existe.
//
// LO QUE NO ESTÁ EN LA LISTA NO SE MUESTRA CRUDO, pero tampoco se pierde: el
// original va a la consola, que es donde lo va a buscar el que tenga que
// arreglarlo.
// ============================================================================
type ErrorDeCuenta = { message: string; code?: string; name?: string };

const MENSAJES: Record<string, string> = {
  invalid_credentials:
    'El correo o la contraseña no coinciden. Si creaste tu cuenta con Google, entrá con ese botón.',
  email_not_confirmed:
    'Todavía no confirmaste tu correo. Buscá el mensaje que te mandamos, mirá también en spam, y tocá el enlace.',
  user_already_exists: 'Ya hay una cuenta con ese correo. Probá entrar en vez de crearla.',
  email_exists: 'Ya hay una cuenta con ese correo.',
  weak_password: 'Esa contraseña es muy fácil de adivinar. Probá con una más larga.',
  same_password: 'Esa es la contraseña que ya tenés. Poné una distinta.',
  email_address_invalid: 'Ese correo no parece válido. Fijate que esté bien escrito.',
  over_request_rate_limit: 'Fueron muchos intentos seguidos. Esperá unos minutos y probá de nuevo.',
  over_email_send_rate_limit:
    // No dice "ya te mandamos uno": el límite es de toda la app, y puede haberlo gastado
    // otra persona.
    'Hay que esperar un rato para mandar otro correo. Si ya pediste uno, fijate si te llegó, también en spam.',
  reauthentication_needed: 'Por seguridad, salí, volvé a entrar y probá de nuevo.',
  // Sólo con el correo de prueba de Supabase, que no le escribe a cualquiera. Con uno
  // propio configurado no debería aparecer nunca.
  email_address_not_authorized:
    'Todavía no podemos mandarle correos a esa dirección. Si tu correo es de Google, probá con ese botón.',
  session_expired: 'Tu sesión venció. Volvé a entrar.',
  session_not_found: 'Tu sesión venció. Volvé a entrar.',
  user_banned: 'Esta cuenta está suspendida.',
  signup_disabled: 'Por ahora no se pueden crear cuentas nuevas.',
};

export function errorDeCuenta(error: ErrorDeCuenta): string {
  const conocido = error.code ? MENSAJES[error.code] : undefined;
  if (conocido) return conocido;

  // Sin internet no hay código: el pedido nunca llegó.
  if (error.name === 'AuthRetryableFetchError') {
    return 'No pudimos conectarnos. Fijate si tenés internet y probá de nuevo.';
  }

  console.error('Error de cuenta sin traducir:', error.code, error.message);
  return 'Algo falló de nuestro lado. Probá de nuevo en un rato.';
}
