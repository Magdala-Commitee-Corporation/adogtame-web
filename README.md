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

Las rutas de API están **solo** en `src/api/rutas.ts` y siguen los servicios reales desplegados en dev (README de cada microservicio). Contrato que usa la web: listas de perros `{ items, total, pagina, limite }` (el resto son arreglos), `POST /auth/login` → `{ idUsuario, rol }` y la cuenta con `GET /auth/me`, errores `{ codigo, mensaje, detalles? }` (`CORREO_EN_USO`, `CONFLICTO`, `SIN_PERMISO`, `NO_AUTENTICADO`) y fotos subidas una por petición (`/auth/me/photo` y `/dogs/photos` con el campo `file`, `/requests/verifications/shelter/photo` con `foto`).

## Estado

Todas las pantallas funcionan contra la API real de dev y contra el modo simulado (que devuelve las mismas formas y códigos).

| RF | Cobertura |
|---|---|
| RF-01, RF-02 | Listado con filtros y paginación, ficha con galería de fotos |
| RF-03, RF-04 | Listados de rescatistas y refugios, perfil público (contacto solo con sesión) |
| RF-05 | Registro, confirmación por enlace y reenvío del correo de confirmación desde el inicio de sesión |
| RF-06, RF-25 | Solicitud de refugio con foto opcional y revisión del administrador (con foto) |
| RF-07, RF-08 | Inicio de sesión, recuperar y restablecer contraseña |
| RF-09, RF-10, RF-11, RF-31, RF-34 | Perfil con foto, cambio de contraseña y de correo, cerrar sesión (este dispositivo o todos), eliminar cuenta |
| RF-12, RF-33 | Favoritos |
| RF-13, RF-14, RF-15 | Test de 7 preguntas y recomendaciones (aviso «Sugerencias generadas con IA» cuando la fuente es la IA; mensaje cuando no hay candidatos) |
| RF-16, RF-17, RF-18, RF-22 | Solicitar, seguir, cancelar, aceptar y rechazar adopciones |
| RF-19 a RF-23, RF-32 | Publicar, editar, eliminar y cambiar el estado de perros con 1 a 5 fotos, mis perros |
| RF-24 | Verificación de rescatista con el estado de la última solicitud (`/requests/verifications/mine`) |
| RF-26 a RF-30 | Administración de usuarios, perros y catálogos |

Pendientes (Fred): ADO-34 a ADO-38 (404, pie de página, privacidad, metadatos y «Acerca de»).

## Pruebas de extremo a extremo (navegador)

`e2e/run.ts` maneja un Chrome real con Puppeteer (`puppeteer-core`) contra dev y recorre, por la interfaz: registro, correo sin confirmar con reenvío, confirmación, inicio de sesión, perfil con foto, test y recomendaciones (A); publicar un perro con 2 fotos, listado con filtros y ficha (B); solicitud de adopción, aceptación, perro adoptado y favoritos (C); verificación de rescatista con cambio de rol (D); refugio con foto, aprobación, definir contraseña e inicio de sesión (E); catálogos, usuarios y perros del administrador (F); contraseña olvidada, cambio de contraseña y cierre de sesión en todos los dispositivos (G); y a 360 y 1280 px, ausencia de desbordamiento horizontal y de errores de consola (R).

```bash
AWS_PROFILE=bier-personal npx tsx e2e/run.ts            # todos los escenarios contra https://dev.adogtame.vieerr.xyz
AWS_PROFILE=bier-personal npx tsx e2e/run.ts A B        # solo algunos (C a G necesitan A y B en la misma ejecución)
E2E_BASE=http://localhost:5173 npx tsx e2e/run.ts       # contra `npm run dev` (el proxy usa la API de dev)
```

- Necesita Chrome (`CHROME_PATH`, por omisión `/usr/bin/google-chrome`) y credenciales de AWS con `logs:FilterLogEvents`: SES está en *sandbox* y los enlaces de correo se leen de los registros de la función `Events` de Auth (`enlace de correo (solo dev)`).
- El administrador sale de `/home/vier/dev/adogtame/.secrets/dev-admin.txt` (`E2E_ADMIN_FILE`); la contraseña no se imprime.
- Cada ejecución crea cuentas `e2e-web-<letra>-<marca>@example.com` que no se limpian. Las capturas (fallas, perfil, ficha, menú a 360 px…) quedan en `e2e/out/` (ignorada por git). Termina con código 1 si falla un escenario o aparece un error de consola o una respuesta 5xx.

## Pendientes de Fred

Quedan marcados con `// TODO(Fred): ADO-xx`: página 404 (ADO-34, comodín del router en `src/App.tsx`) y pie de página (ADO-35, `src/componentes/Layout.tsx`). Las tareas ADO-36, ADO-37 y ADO-38 no se tocaron.

## CI/CD y pruebas

- **Pruebas:** `npm test` corre las unitarias (`test/`, Vitest) y `npm run test:coverage` exige el mínimo sobre la lógica sin interfaz (`vitest.config.ts`). Las pruebas de navegador (`e2e/`) se ejecutan a mano contra dev (no están en el CI porque necesitan AWS y Chrome); las convenciones de los demás repos están en [`TESTING.md`](https://github.com/Magdala-Commitee-Corporation/adogtame-shared/blob/dev/TESTING.md).
- **CI** (`.github/workflows/ci.yml`): en cada *pull request* a `dev`, `testing` o `main`, y en cada *push* a `testing`, corre con Node 24 lint (oxlint), `build` (incluye `tsc -b`) y pruebas unitarias (Vitest). En los PR a `testing` o `main` y en los *push* a `testing` exige además cobertura mínima (90 % de líneas y ramas, 85 % de funciones) y `npm audit` sin vulnerabilidades altas en las dependencias de producción. El check `CI` resume el resultado. No accede a AWS.
- **Despliegue a `dev`:** al unir a `dev`, `.github/workflows/cd.yml` valida con el CI y luego ejecuta `npx sst deploy --stage dev` con el rol de GitHub OIDC `adogtame-github-deploy-dev` (variable de repositorio `AWS_DEPLOY_ROLE_ARN`). Hay un solo despliegue a la vez por repositorio (`concurrency`).
- **Producción:** el trabajo `deploy-prod` (rama `main`) está **desactivado**: solo corre si la variable `DEPLOY_PROD` vale `true` y existe `AWS_DEPLOY_ROLE_ARN_PROD`.
