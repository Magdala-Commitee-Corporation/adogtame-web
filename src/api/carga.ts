/** Contador global de peticiones en curso, para el indicador de carga (RNF-01). */

let pendientes = 0;
const oyentes = new Set<() => void>();

const avisar = () => oyentes.forEach((f) => f());

export const carga = {
  inicio() {
    pendientes += 1;
    avisar();
  },
  fin() {
    pendientes = Math.max(0, pendientes - 1);
    avisar();
  },
  suscribir(f: () => void) {
    oyentes.add(f);
    return () => {
      oyentes.delete(f);
    };
  },
  leer: () => pendientes,
};
