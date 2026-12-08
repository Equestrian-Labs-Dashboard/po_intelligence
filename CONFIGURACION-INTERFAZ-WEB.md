# Configuración desde GitHub y Cloudflare web

Esta guía usa solo GitHub.com, Cloudflare Dashboard y Google Cloud Console. El repositorio público sirve para revisar el diseño; las ventas, el inventario y las P.O. reales se activan después de cambiarlo a privado.

## 1. Crear el repositorio para revisar el diseño

1. En GitHub.com elige **New repository**. Ponle, por ejemplo, `po-intelligence-corro-cavali`, déjalo **Public** para la primera revisión y créalo vacío, sin README ni plantilla.
2. Extrae el paquete del proyecto en el Explorador de archivos de Windows.
3. En la página principal del repositorio abre **Add file → Upload files**. Arrastra el contenido extraído, incluido `.github`, y confirma que `index.html`, `functions`, `data`, `scripts` y `.github` queden directamente en la raíz del repositorio. Escribe un mensaje como `Add P.O. Intelligence project` y confirma el commit en `main`.
4. El paquete contiene el diseño, datos ficticios y dos CSV vacíos con encabezados. No contiene ventas reales ni credenciales.

GitHub permite subir archivos o carpetas desde esa pantalla, hasta 100 archivos por carga y 25 MiB por archivo. Si la carga supera el límite, súbela en varios grupos conservando las carpetas. [Instrucciones de GitHub para subir archivos](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository).

## 2. Publicar la vista previa en Cloudflare Pages

1. En Cloudflare abre **Workers & Pages → Create application → Pages → Connect to Git** y autoriza GitHub.
2. Selecciona el repositorio y la rama `main`.
3. En build settings elige **None**. Deja vacío el build command y usa `.` como build output directory. La carpeta `functions` y el archivo `_routes.json` deben permanecer en la raíz junto a `index.html`; `_routes.json` ejecuta autenticación en la página, API y archivos de datos, sin invocarla al servir CSS/JS público.
4. Crea el proyecto. Cloudflare publica el diseño de muestra. Todavía no agregues los Shopify secrets. [Configuración oficial de Pages con Git](https://developers.cloudflare.com/pages/get-started/git-integration/).

## 3. Proteger la página con el mismo registro de Purchase

Antes de cargar Shopify, revisa el diseño y luego cambia el repositorio a privado desde **Settings → General → Danger Zone → Change repository visibility → Private**. Hazlo antes del 15 de diciembre de 2026; si la Action llega a esa fecha con el repositorio público, se detiene sin leer los tokens. **Después de la primera sincronización real, conserva el repositorio privado:** los exports quedan guardados en el historial Git y volverlo público expondría ese historial.

En el proyecto de Pages abre **Settings → Variables and Secrets** y agrega los siguientes valores en el entorno **Production**:

| Tipo | Nombre | Valor |
|---|---|---|
| Variable | `AUTH_REQUIRED` | `true` |
| Variable | `GOOGLE_CLIENT_ID` | El mismo OAuth Client ID usado por Purchase |
| Variable | `USER_REGISTRY_SHEET_ID` | ID de la hoja de usuarios de Purchase |
| Variable | `USER_REGISTRY_TAB` | Nombre exacto de la pestaña que usa Purchase |
| Variable | `USER_REGISTRY_CACHE_SECONDS` | `30` |
| Variable | `SESSION_TTL_SECONDS` | `28800` |
| Variable | `ACCESS_LOG_SHEET_ID` | ID de la hoja de registro; puede ser la misma hoja de usuarios |
| Variable | `ACCESS_LOG_TAB` | `Access Logs` o la pestaña existente de Purchase |
| Secret (Encrypt) | `SESSION_SECRET` | Cadena aleatoria nueva de al menos 32 caracteres |
| Secret (Encrypt) | `GOOGLE_CREDENTIALS` | JSON original de la cuenta de servicio que tiene acceso a la hoja |

Google OAuth tiene que aceptar el origen `https://TU-PROYECTO.pages.dev`: en Google Cloud Console, abre el OAuth Client ID y agrégalo a **Authorized JavaScript origins**. No agregues una ruta al final. Comparte la hoja con el correo de la cuenta de servicio si todavía no tiene acceso. Cloudflare oculta los secretos después de guardarlos; para `GOOGLE_CREDENTIALS` usa el JSON original guardado de forma segura, no intentes copiarlo desde la pantalla de Purchase.

En **Preview** deja `AUTH_REQUIRED=false` o sin configurar. El preview muestra solo el demo; las rutas `/data/*` responden bloqueadas hasta que su entorno tenga autenticación activa. Configura las credenciales y el inicio de sesión real en Production.

En la pestaña que usa Purchase, agrega o actualiza la fila del usuario con su correo verificado. La hoja debe tener encabezados `Email` y `Report Access`; para las tiendas añade también `Branch Access` o `Brand`. Pon `po_intelligence` en **Report Access** y `Corro`, `Cavali` o ambos en **Branch Access**. El middleware valida los dos permisos tanto para la página como para cada archivo, registra accesos en la hoja configurada y evita guardar respuestas de datos en caché.

## 4. Configurar la actualización semanal de Shopify

En GitHub abre **Settings → Actions → General → Workflow permissions**, selecciona **Read and write permissions** y guarda. La Action tiene `contents: write` porque confirma en el repositorio los cuatro archivos de datos separados por tienda. [Permisos del `GITHUB_TOKEN`](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository).

Luego ve a **Settings → Secrets and variables → Actions** y crea estos cuatro **repository secrets**. Pega en los campos correspondientes las credenciales existentes de cada tienda; nunca las escribas en un archivo:

| Secret | Valor |
|---|---|
| `CORRO_SHOPIFY_STORE` | Dominio Shopify de Corro |
| `CORRO_SHOPIFY_TOKEN` | Token existente de Corro |
| `CAVALI_SHOPIFY_STORE` | Dominio Shopify de Cavali |
| `CAVALI_SHOPIFY_TOKEN` | Token existente de Cavali |

Crea estas **Actions variables** (no secrets): `SHOPIFY_API_VERSION=2026-10`, `SHOPIFYQL_PAGE_SIZE=1000` y `SHOPIFYQL_MIN_DELAY_MS=6500`. Los tokens deben conservar los permisos existentes para leer productos, inventario, ubicaciones y reportes. ShopifyQL requiere `read_reports` y también acceso de nivel 2 a datos protegidos de clientes para usar su API; valida que la app de Shopify que emitió esos tokens ya tenga esa autorización. [Scopes de Shopify](https://shopify.dev/docs/api/usage/access-scopes) · [Requisito de ShopifyQL](https://shopify.dev/docs/api/admin-graphql/latest/queries/shopifyqlQuery).

La workflow `P.O. Intelligence · Refresh Shopify exports` está programada para cada martes a las **11:00 a. m. de Bolivia**, desde el **15 de diciembre de 2026**. Antes de esa fecha termina el setup; después de privatizar y guardar los secrets, podrás iniciarla desde **Actions → P.O. Intelligence · Refresh Shopify exports → Run workflow**. Cada ejecución actualiza ventas e inventario de ambas tiendas en el repositorio privado. Cloudflare Pages se conecta al mismo repo y despliega los cambios de Git automáticamente; no hace falta crear un `CLOUDFLARE_API_TOKEN` para esa Git integration.

## 5. Mantener las P.O. desde GitHub web

Para cargar una P.O., abre `data/purchase-orders/corro.csv` o `data/purchase-orders/cavali.csv` en GitHub, selecciona el lápiz **Edit this file**, agrega una fila por SKU y confirma el cambio. Conserva los encabezados; usa `store=corro` o `store=cavali`, fecha `YYYY-MM-DD`, el vendor tal como aparece en Shopify, SKU y cantidad entera positiva. Cloudflare vuelve a publicar el commit y el dashboard carga el archivo autorizado para esa tienda.

Esta versión compara las P.O. con Shopify y permite guardar decisiones y señales de mercado durante la sesión. BILL no alimenta todavía los CSV automáticamente; tampoco se envían emails ni se actualizan órdenes desde el dashboard.
