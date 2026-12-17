import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/fraunces/opsz.css";
import "@fontsource-variable/figtree";
import "./estilos/base.css";
import "./estilos/componentes.css";
import "./estilos/paginas.css";
import App from "./App.tsx";

async function arrancar() {
  // El mock solo se incluye si VITE_API_MOCK=true al construir; en producción queda fuera del paquete.
  if (import.meta.env.VITE_API_MOCK === "true") {
    const { instalarMock } = await import("./api/mock/instalar.ts");
    instalarMock();
  }
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void arrancar();
