/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_STAGE?: string;
  /** "true" activa la API simulada (datos de ejemplo, sin red). */
  readonly VITE_API_MOCK?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
