# adogtame-web

Aplicación web de Adogtame: React 19 + Vite + TypeScript, publicada como sitio estático en el CloudFront de `adogtame-infra` con SST v4. La API se consume en el mismo origen bajo `/api/<servicio>`; la sesión es la cookie `HttpOnly` `adog_sesion`.

| Stage | URL |
|---|---|
| `dev` | https://dev.adogtame.vieerr.xyz |
| `prod` | https://adogtame.vieerr.xyz |

## Cómo ejecutarla

```bash
npm install
npm run dev                      # contra el ambiente dev (el proxy de Vite envía /api y /fotos a dev.adogtame.vieerr.xyz)
VITE_API_MOCK=true npm run dev   # con API simulada: sin red ni backend
npm run build && npm run lint
npm run deploy:dev               # requiere el perfil de AWS bier-personal y adogtame-infra en dev
```

### Modo simulado (mock)

Con `VITE_API_MOCK=true` se reemplaza `window.fetch` para las rutas `/api/*` (`src/api/mock/`). El cliente real se usa igual (cookies, tiempos, errores), pero las respuestas salen de un servidor en memoria con datos de ejemplo en español y el mismo contrato de errores. La pantalla de inicio de sesión muestra cuentas de demostración (contraseña `Demo1234`): `persona@`, `rescatista@`, `refugio@` y `admin@demo.test`. Los datos se reinician al recargar. El código del mock **no entra** en el paquete de producción (se importa de forma dinámica solo con la variable activa). Para probar enlaces de correo use `?token=abc`; `invalido` o `expirado` simulan un enlace vencido.

## Rutas

| Ruta | Quién | RF |
|---|---|---|
| `/` | Todos | RF-01 |
| `/perros/:id` | Todos (contacto con sesión) | RF-02, RF-04, RF-12, RF-16 |
| `/rescatistas`, `/refugios`, `/usuarios/:id` | Todos | RF-03, RF-04 |
| `/registro`, `/registro-refugio` | Visitante | RF-05, RF-06 |
| `/iniciar-sesion`, `/recuperar-contrasena` | Visitante | RF-07, RF-08 |
| `/restablecer-contrasena`, `/definir-contrasena`, `/confirmar-correo`, `/confirmar-cambio-correo` (`?token=`) | Enlaces de correo | RF-05, RF-08, RF-25, RF-26, RF-31 |
| `/cuenta`, `/cuenta/contrasena`, `/cuenta/correo` | Registrado | RF-09, RF-10, RF-11, RF-31, RF-34 |
| `/favoritos` | Registrado | RF-12, RF-33 |
| `/recomendaciones` | Visitante (aviso), adoptante | RF-14 |
| `/test`, `/mis-solicitudes` | Adoptante (no REFUGIO) | RF-13, RF-15, RF-17, RF-18 |
| `/verificacion` | Solo MIEMBRO | RF-24 |
| `/mis-perros`, `/perros/nuevo`, `/perros/:id/editar`, `/solicitudes-recibidas` | Registrado (publicador) | RF-19 a RF-23, RF-32 |
| `/admin/verificaciones`, `/admin/usuarios`, `/admin/perros`, `/admin/catalogos` | ADMINISTRADOR | RF-25 a RF-30 |

Un visitante en una ruta protegida va a `/iniciar-sesion?volver=<ruta>`; un rol sin permiso ve un aviso. El servidor es quien autoriza de verdad (RNF-04).

## Estructura

```
src/
  api/          cliente.ts (fetch, tiempos, errores, 401), errores.ts, carga.ts (indicador global),
                rutas.ts (todas las rutas de API), servicios.ts (funciones tipadas), tipos.ts
    mock/       datos.ts, servidor.ts (rutas simuladas), instalar.ts
  sesion/       SesionProvider.tsx y useSesion.ts (GET /api/auth/me, rol, cerrar sesión)
  componentes/  Layout, Menu, Guardia, Entrada (campos con error), Avisos (confirmaciones), TarjetaPerro, GestorFotos…
  hooks/        useCarga (consultas cancelables), useEnvio (formularios y errores por campo)
  paginas/      Explorar, Acceso, Cuenta, Adopcion, Publicar, Admin
  estilos/      base.css, componentes.css, paginas.css
  util/         formato.ts, roles.ts, navegacion.ts
```

Las rutas de API están **solo** en `src/api/rutas.ts` (siguen `adog_MS.md`; las marcadas `SUPUESTO` no están en la especificación).

## Pendientes de Fred

Quedan marcados con `// TODO(Fred): ADO-xx`: página 404 (ADO-34, comodín del router en `src/App.tsx`) y pie de página (ADO-35, `src/componentes/Layout.tsx`). Las tareas ADO-36, ADO-37 y ADO-38 no se tocaron.

## CI/CD y pruebas

- **Pruebas:** la web aún no tiene pruebas automáticas; las convenciones de los demás repos están en [`TESTING.md`](https://github.com/Magdala-Commitee-Corporation/adogtame-shared/blob/dev/TESTING.md).
- **CI** (`.github/workflows/ci.yml`): en cada *push* y *pull request* a `dev` o `main` corre `npm ci` con Node 20.
- **Calidad:** el CI corre `npm run lint` y `npm run build` (incluye `tsc -b`).
- **Despliegue a `dev`:** al unir a `dev`, el CI espera las pruebas y ejecuta `npx sst deploy --stage dev` con el rol de GitHub OIDC `adogtame-github-deploy-dev` (variable de repositorio `AWS_DEPLOY_ROLE_ARN`). Hay un solo despliegue a la vez por repositorio (`concurrency`).
- **Producción:** el trabajo `deploy-prod` (rama `main`) está **desactivado**: solo corre si la variable `DEPLOY_PROD` vale `true` y existe `AWS_DEPLOY_ROLE_ARN_PROD`.
