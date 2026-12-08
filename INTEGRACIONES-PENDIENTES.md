# Estado de integraciones · P.O. Intelligence

| Parte | Estado |
|---|---|
| Interfaz | Dashboard moderno, comparación por P.O./vendor/SKU/variante, revisión ejecutiva, señales documentadas y exportación de resumen. El demo público usa solo datos ilustrativos. |
| Acceso al dashboard | Público y sin inicio de sesión. No valida usuarios ni filtra por tienda; cualquier visitante puede consultar la información desplegada. |
| Shopify Corro + Cavali | Extractor GraphQL/ShopifyQL listo; secretos de tienda se leen solo durante la extracción. Publica ventas mensuales con cobertura certificada e inventario `on_hand` por almacén en cuatro archivos separados por tienda. |
| GitHub Actions | Semanal, martes 15:00 UTC / 11:00 Bolivia, desde 15-dic-2026. Tiene ejecución manual, valida fecha y repositorio privado antes de exponer credenciales al extractor. |
| Cloudflare Pages | Git integration desde la raíz del repositorio. Sirve públicamente el dashboard y los archivos `/data/*`; no requiere variables ni secretos de Google para autenticación. |
| P.O. de BILL | Fuente manual por ahora: editar `data/purchase-orders/corro.csv` y `cavali.csv` desde GitHub web. No hay conexión automática con BILL. |
| Email y flujo de aprobación | Pendiente: no envía mensajes ni aprueba/rechaza órdenes automáticamente. El resumen puede exportarse para la revisión humana. |

## Shopify

GitHub Actions recibe `CORRO_SHOPIFY_STORE`, `CORRO_SHOPIFY_TOKEN`, `CAVALI_SHOPIFY_STORE` y `CAVALI_SHOPIFY_TOKEN` desde repository secrets. Valores no se imprimen ni se guardan en el proyecto. El repositorio debe ser privado antes de la primera extracción. La página de Cloudflare es pública, así que los datos exportados pueden ser vistos por cualquier visitante.

El token/app Shopify requiere permisos de lectura para productos, inventario, ubicaciones e informes. ShopifyQL requiere `read_reports` y aprobación de nivel 2 de datos protegidos de cliente. [Scopes de Shopify](https://shopify.dev/docs/api/usage/access-scopes) · [Requisito de ShopifyQL](https://shopify.dev/docs/api/admin-graphql/latest/queries/shopifyqlQuery).

## Formato P.O.

```text
P.O.:       store, po_id, ordered_at, vendor, sku, product, variant, color, size, quantity, status
Ventas:     store, month, vendor, sku, variant, color, size, units
Inventario: store, vendor, sku, variant, color, size, on_hand
```

`store` es `corro` o `cavali`. La comparación de Shopify se hace por tienda, vendor, SKU y variante. La cobertura mensual está certificada antes de marcar un período completo.

## Pendientes para completar el flujo pedido

1. Conectar BILL por OAuth/API/webhook para capturar nuevas P.O. e historial de órdenes abiertas.
2. Confirmar con el equipo la revisión inicial de las últimas tres P.O. por tienda.
3. Definir el lapso entre Cecilia y Tatum, destinatarios y texto; agregar envío idempotente con aprobación humana.
4. Acordar fuentes para señales externas y su registro con enlace y fecha por SKU.

No crear secretos `BILL_*` o de correo hasta que exista una integración que los use. Git integration de Cloudflare Pages no requiere que guardes un token de Cloudflare en GitHub.
