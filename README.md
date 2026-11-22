# adogtame-web

Aplicación web de Adogtame: React + Vite (TypeScript), publicada como sitio estático en el CloudFront de `adogtame-infra` con SST v4.

| Stage | URL |
|---|---|
| `dev` | https://dev.adogtame.vieerr.xyz |
| `prod` | https://adogtame.vieerr.xyz |

```bash
npm install
npm run dev          # Vite en local
npm run deploy:dev
npm run deploy:prod
```

Requiere el perfil de AWS `bier-personal` y que `adogtame-infra` esté desplegado en el mismo stage.
