# Configuración desde las interfaces web

Esta versión no tiene login. **El dashboard de Cloudflare y los archivos de datos que despliega quedan visibles para cualquiera que tenga el enlace.** Hacer privado el repositorio de GitHub protege el código, el historial y los secretos de Actions, pero no vuelve privado el sitio publicado.

## 1. Subir el proyecto a GitHub

1. Extrae el ZIP del proyecto en Windows.
2. Para revisar solo el diseño de muestra, crea un repositorio público vacío y sube el contenido con **Add file → Upload files**, conservando `.github` en la raíz.
3. Antes de configurar o ejecutar la extracción Shopify, cambia el repositorio a **Private** en **Settings → General → Danger Zone → Change repository visibility**. El workflow está programado para los martes a las 11:00 a. m. de Bolivia, desde el 15 de diciembre de 2026, y se detiene si el repositorio está público.
4. Si reemplazas una versión anterior del proyecto, además de subir estos archivos elimina desde GitHub los módulos de login antiguos indicados al final de esta guía. Subir archivos nuevos no borra archivos viejos automáticamente.

GitHub permite subir desde el navegador hasta 100 archivos por carga y 25 MiB por archivo. [Instrucciones para subir archivos](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository).

## 2. Publicar en Cloudflare Pages

1. En Cloudflare abre **Workers & Pages → Create application → Pages → Connect to Git** y autoriza GitHub.
2. Selecciona el repositorio y la rama `main`.
3. Configura el proyecto como sitio estático: Framework preset **None**, build command vacío y build output directory `.`. `index.html`, `_routes.json` y la carpeta `functions` deben quedar en la raíz.
4. Guarda y espera el deployment. No configures Google OAuth ni secretos de login: ya no existen rutas de autenticación ni registro de usuarios.

### Limpiar las variables antiguas de Cloudflare

En el proyecto Pages abre **Settings → Variables and Secrets** y elimina las variables/secrets que solo servían para el login anterior: `AUTH_REQUIRED`, `GOOGLE_CLIENT_ID`, `GOOGLE_CREDENTIALS`, `SESSION_SECRET`, `USER_REGISTRY_SHEET_ID`, `USER_REGISTRY_TAB`, `USER_REGISTRY_CACHE_SECONDS`, `SESSION_TTL_SECONDS`, `ACCESS_LOG_SHEET_ID` y `ACCESS_LOG_TAB`. No las reemplaces por otros permisos.

No pongas tokens Shopify en Cloudflare. El sitio está abierto; los tokens se necesitan solo durante el workflow privado de GitHub Actions.

## 3. Preparar los permisos de escritura y secretos de GitHub Actions

En GitHub abre **Settings → Actions → General → Workflow permissions**, selecciona **Read and write permissions** y guarda. El workflow confirma al repositorio los exports nuevos. [Permisos del `GITHUB_TOKEN`](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository).

Luego abre **Settings → Secrets and variables → Actions** y crea estos cuatro **repository secrets** usando las credenciales de Shopify ya entregadas. No escribas sus valores en esta guía, archivos, commits ni capturas:

| Secret | Contenido |
|---|---|
| `CORRO_SHOPIFY_STORE` | Dominio de la tienda Corro |
| `CORRO_SHOPIFY_TOKEN` | Token de Shopify de Corro |
| `CAVALI_SHOPIFY_STORE` | Dominio de la tienda Cavali |
| `CAVALI_SHOPIFY_TOKEN` | Token de Shopify de Cavali |

Crea también estas **Actions variables**: `SHOPIFY_API_VERSION=2026-10`, `SHOPIFYQL_PAGE_SIZE=1000` y `SHOPIFYQL_MIN_DELAY_MS=6500`. Los tokens deben tener permisos de lectura para productos, inventario, ubicaciones e informes. ShopifyQL requiere `read_reports` y autorización de nivel 2 para datos protegidos de clientes. [Scopes de Shopify](https://shopify.dev/docs/api/usage/access-scopes) · [Requisito de ShopifyQL](https://shopify.dev/docs/api/admin-graphql/latest/queries/shopifyqlQuery).

La ejecución automática empieza el 15 de diciembre de 2026. Se puede iniciar manualmente desde **Actions → P.O. Intelligence · Refresh Shopify exports → Run workflow**. Cada semana actualiza los CSV/JSON de ventas e inventario. Cloudflare despliega los commits del repositorio conectado.

**Privado en GitHub no significa privado en Cloudflare:** una vez desplegados, los datos de Shopify y P.O. pueden descargarse de la página pública. No ejecutes la Action si esos datos no deben ser públicos. La extracción se detiene ante un repositorio público, pero Cloudflare no añade control de acceso.

## 4. Mantener las P.O. desde GitHub web

Abre `data/purchase-orders/corro.csv` o `data/purchase-orders/cavali.csv`, selecciona **Edit this file**, agrega una fila por SKU y confirma el cambio. Conserva los encabezados y usa tienda (`corro` o `cavali`), fecha `YYYY-MM-DD`, vendor, SKU y cantidad entera positiva. Cloudflare publicará el cambio automáticamente.

## Archivos de autenticación antiguos que hay que borrar al actualizar un repositorio existente

Desde GitHub elimina estos 11 archivos si ya están en tu repositorio; subir una versión nueva del ZIP no los elimina por sí solo:

```text
functions/api/config.js
functions/api/login.js
functions/api/logout.js
functions/api/me.js
functions/_lib/audit.js
functions/_lib/authz.js
functions/_lib/google_identity.js
functions/_lib/google.js
functions/_lib/http.js
functions/_lib/registry.js
functions/_lib/session.js
```

La carpeta `functions/_middleware.js` que queda en este proyecto solo valida los nombres de archivos de datos y evita caché; no comprueba identidades ni permisos.
