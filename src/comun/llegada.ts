// ============================================================================
// CÓMO SE LLEGÓ: LOS ENLACES DE LOS CORREOS
//
// Quien toca el enlace de "olvidé mi contraseña" vuelve a la app ya adentro, con la
// sesión colgando después del # de la dirección. Hay que darse cuenta de que vino a
// eso: si no, entra como si nada y la contraseña sigue siendo la que no se acuerda.
//
// SE LEE ACÁ, AL CARGAR EL ARCHIVO, y no adentro de un componente. Supabase lee lo
// mismo y después lo borra de la dirección, así que más tarde ya no está. Su aviso
// (PASSWORD_RECOVERY) sale una sola vez, y si la pantalla todavía no se había dibujado
// se perdía.
//
// Un enlace vencido o ya usado también vuelve, con el error en el mismo lugar. Sirven
// una vez, y algunos correos los abren solos para revisarlos: pasa más de lo que parece.
// ============================================================================
const llego = new URLSearchParams(window.location.hash.slice(1));

// Se apagan cuando ya se atendieron: si no, al cerrar sesión sin recargar volvía a
// aparecer la misma pantalla.
export const LLEGADA = {
  aCambiarLaClave: llego.get('type') === 'recovery',
  conEnlaceVencido: llego.get('error_code') === 'otp_expired',
};

// Que al recargar no vuelva a decir que venció.
if (LLEGADA.conEnlaceVencido) {
  window.history.replaceState(null, '', window.location.pathname);
}
