import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { AvisosProvider } from "./componentes/Avisos.tsx";
import { Guardia } from "./componentes/Guardia.tsx";
import { Layout } from "./componentes/Layout.tsx";
import { Catalogos, PerrosAdmin, Usuarios, Verificaciones } from "./paginas/Admin.tsx";
import { ConfirmarCambioCorreo, ConfirmarCorreo, DefinirContrasena, IniciarSesion, RecuperarContrasena, Registro, RegistroRefugio, RestablecerContrasena } from "./paginas/Acceso.tsx";
import { MisSolicitudes, RecomendacionesPagina, TestPagina } from "./paginas/Adopcion.tsx";
import { CambiarContrasena, CambiarCorreo, Favoritos, MiCuenta, SolicitarVerificacion } from "./paginas/Cuenta.tsx";
import { FichaPerro, Inicio, PerfilPublicoPagina, Refugios, Rescatistas } from "./paginas/Explorar.tsx";
import { FormularioPerroPagina, MisPerros, SolicitudesRecibidas } from "./paginas/Publicar.tsx";
import { SesionProvider } from "./sesion/SesionProvider.tsx";
import { puede } from "./util/roles.ts";

/**
 * Mapa de rutas. Las secciones por rol usan <Guardia>: un visitante va a iniciar sesión
 * y un rol sin permiso ve un aviso. La autorización real es del servidor.
 */
export default function App() {
  return (
    <BrowserRouter>
      <SesionProvider>
        <AvisosProvider>
          <Routes>
            <Route element={<Layout />}>
              {/* Visitante (públicas) */}
              <Route index element={<Inicio />} />
              <Route path="perros/:id" element={<FichaPerro />} />
              <Route path="rescatistas" element={<Rescatistas />} />
              <Route path="refugios" element={<Refugios />} />
              <Route path="usuarios/:id" element={<PerfilPublicoPagina />} />
              <Route path="registro" element={<Registro />} />
              <Route path="registro-refugio" element={<RegistroRefugio />} />
              <Route path="iniciar-sesion" element={<IniciarSesion />} />
              <Route path="recuperar-contrasena" element={<RecuperarContrasena />} />
              <Route path="restablecer-contrasena" element={<RestablecerContrasena />} />
              <Route path="definir-contrasena" element={<DefinirContrasena />} />
              <Route path="confirmar-correo" element={<ConfirmarCorreo />} />
              <Route path="confirmar-cambio-correo" element={<ConfirmarCambioCorreo />} />
              <Route path="recomendaciones" element={<RecomendacionesPagina />} />

              {/* Registrado */}
              <Route element={<Guardia />}>
                <Route path="cuenta" element={<MiCuenta />} />
                <Route path="cuenta/contrasena" element={<CambiarContrasena />} />
                <Route path="cuenta/correo" element={<CambiarCorreo />} />
                <Route path="favoritos" element={<Favoritos />} />
                <Route path="mis-perros" element={<MisPerros />} />
                <Route path="perros/nuevo" element={<FormularioPerroPagina />} />
                <Route path="perros/:id/editar" element={<FormularioPerroPagina />} />
                <Route path="solicitudes-recibidas" element={<SolicitudesRecibidas />} />
              </Route>

              {/* Adoptante (MIEMBRO, RESCATISTA, ADMINISTRADOR) */}
              <Route element={<Guardia permitido={puede.adoptar} />}>
                <Route path="test" element={<TestPagina />} />
                <Route path="mis-solicitudes" element={<MisSolicitudes />} />
              </Route>
              <Route element={<Guardia permitido={puede.solicitarVerificacion} />}>
                <Route path="verificacion" element={<SolicitarVerificacion />} />
              </Route>

              {/* Administrador */}
              <Route element={<Guardia roles={["ADMINISTRADOR"]} />}>
                <Route path="admin/verificaciones" element={<Verificaciones />} />
                <Route path="admin/usuarios" element={<Usuarios />} />
                <Route path="admin/perros" element={<PerrosAdmin />} />
                <Route path="admin/catalogos" element={<Catalogos />} />
              </Route>

              {/* TODO(Fred): ADO-34 reemplazar este redireccionamiento por la página NotFound (404) con un enlace al inicio. */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </AvisosProvider>
      </SesionProvider>
    </BrowserRouter>
  );
}
