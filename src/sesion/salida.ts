/** Marca que el cierre de sesión es voluntario: la ruta protegida vuelve al inicio en vez de pedir iniciar sesión. */
let saliendo = false;
export const marcarSalida = () => {
  saliendo = true;
};
export const salidaVoluntaria = () => saliendo;
export const limpiarSalida = () => {
  saliendo = false;
};
