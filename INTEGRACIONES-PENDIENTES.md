# Integraciones pendientes · P.O. Intelligence

## Flujo objetivo

1. Leer nuevas P.O. de mercancía de BILL, con tienda, vendor, fecha, estado, SKU/variante y unidades.
2. Consultar ventas Shopify de Corro y Cavali por variante y mes para al menos dos temporadas comparables.
3. Consultar existencias actuales por ubicación y conservar claro el alcance de stock de cada tienda.
4. Comparar además las otras P.O. abiertas de BILL para esa tienda y variante.
5. Preparar el resumen ejecutivo cuando ingrese la P.O.; validar primero las últimas tres P.O. históricas.
6. Enviar primero a Cecilia para revisión y después compartir con Tatum. La conversación propone un aviso entre 2 y 24 horas; el intervalo final queda por definir.

## Conexiones necesarias

| Fuente | Estado | Campos que necesita la app |
|---|---|---|
| BILL | Pendiente de acceso/API | Tienda, ID de P.O., fecha, vendor, estado, SKU, producto, variante/color/talla, unidades ordenadas |
| Shopify Corro | Pendiente de credenciales | Ventas mensuales por variante para dos temporadas, catálogo/SKU/vendor y snapshot de inventario |
| Shopify Cavali | Pendiente de credenciales | El mismo contrato de Shopify, identificado como `store=cavali` y separado de Corro |
| Otras P.O. abiertas | Pendiente de la conexión BILL | Unidades aún abiertas por tienda, vendor y SKU/variante; deduplicar la P.O. actual |
| Mercado externo | Captura manual disponible | Búsqueda, promoción de vendor, oferta de competidor o clima; URL, fecha revisada y SKU/variante relacionado |
| Email y disparador | Pendiente | Notificación tras P.O. nueva, destinatarios aprobados, retraso y entrega de Cecilia a Tatum |

## Contrato de datos ya soportado

La interfaz importa CSV o arreglos JSON con estas columnas:

```text
P.O.:       store, po_id, ordered_at, vendor, sku, product, variant, color, size, quantity, status
Ventas:     store, month, vendor, sku, variant, color, size, units
Inventario: store, vendor, sku, variant, color, size, on_hand
```

`store` es obligatorio (`corro` o `cavali`). La clave de cruce es tienda + vendor + SKU + variante. No se debe inferir una tienda por vendor si la fuente no identifica a qué tienda pertenece la orden.

Una temporada solo se marca completa si hay filas fuente para cada mes del intervalo en esa tienda. Para convertir filas ausentes en cero, el extractor debe certificar que el mes completo fue consultado y que su export cubre el catálogo; de lo contrario la temporada debe seguir incompleta.

## Implementación de producción

- Ejecutar extracción y lectura de BILL/Shopify en GitHub Actions o runtime servidor con credenciales guardadas como secrets. No poner tokens en GitHub Pages ni en los archivos del navegador.
- Crear un conector y estado de cobertura independiente para cada tienda. Validar el token/tienda y no publicar si falta una de ellas o si la extracción quedó paginada a medias.
- Publicar solo un paquete de datos normalizado y mínimo, después de una extracción completa. Evitar escribir exports originales, datos personales de clientes o tokens en el repo.
- Para BILL, preferir webhook de nueva P.O.; usar polling programado si no hay webhook habilitado. Procesar de forma idempotente para no reenviar la misma P.O.
- Guardar cada revisión y evidencia de mercado con fuente, fecha y P.O. asociada. La evidencia externa no debe cambiar cantidades automáticamente.
- Probar con las últimas tres P.O. antes de habilitar alertas. Acordar demora (2–24 horas), revisar destinatarios y probar el resumen con Cecilia antes de enviarlo a Tatum.

## Secrets por definir

Nombres sugeridos, vacíos intencionalmente:

- `BILL_CLIENT_ID`, `BILL_CLIENT_SECRET`, `BILL_REFRESH_TOKEN` o credenciales OAuth equivalentes.
- `CORRO_SHOPIFY_STORE`, `CORRO_SHOPIFY_TOKEN`.
- `CAVALI_SHOPIFY_STORE`, `CAVALI_SHOPIFY_TOKEN`.
- `PO_REVIEW_EMAIL_FROM`, `PO_REVIEW_EMAIL_TO_CECILIA`, `PO_REVIEW_EMAIL_TO_TATUM` (configuración de entrega segura, no valores dentro del sitio).

No activar el envío hasta verificar el acceso a las cuentas, destinatarios y alcance de datos permitido para cada tienda.
