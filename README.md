# Corro + Cavali · P.O. Intelligence

Aplicación independiente para revisar órdenes de compra por tienda, vendor, SKU, color y talla. **No forma parte del dashboard Purchase.** La carpeta se puede subir sola como un nuevo repositorio GitHub.

## Abrir y publicar

La aplicación es estática: abre `index.html` o sube el contenido de esta carpeta a la raíz de un repositorio nuevo y habilita GitHub Pages para la rama `main` y la carpeta raíz. No requiere instalación ni build.

## Funciones listas

- Importa exports normalizados de BILL, ventas mensuales e inventario en CSV o JSON desde el navegador.
- Separa **Corro** y **Cavali** en todos los cálculos. El selector permite revisar todas las P.O. o filtrar una tienda; nunca suma ventas entre tiendas.
- Compara cada línea contra dos temporadas completas (año calendario, octubre–septiembre o abril–marzo).
- Contrasta unidades pedidas, ventas, existencias y unidades de otras P.O. abiertas incluidas en el archivo.
- Marca aumentos grandes, exceso de oferta combinada, cantidades bajas, falta de demanda e historial incompleto.
- Señala variantes del vendor con ventas históricas que no aparecen en la P.O.
- Registra hallazgos de búsqueda, promociones de vendor, competidores y clima con fecha y URL de origen.
- Guarda la decisión y nota del manager por P.O. y las incluye en el resumen exportado.
- Exporta el detalle CSV y un resumen ejecutivo para leer en menos de dos minutos.

Los umbrales son alertas para revisar; no cambian una orden. Si faltan meses de un período, la temporada se muestra incompleta y no se trata como cero ventas. El stock es el último snapshot importado, no el stock en la fecha de la P.O.

## Importación

Descarga los esquemas con **Download import templates**. Incluyen la columna `store`, que acepta `corro` o `cavali`:

- P.O.: `store, po_id, ordered_at, vendor, sku, product, variant, color, size, quantity, status`
- Shopify sales mensual: `store, month, vendor, sku, variant, color, size, units`
- Shopify inventory actual: `store, vendor, sku, variant, color, size, on_hand`

Fechas `YYYY-MM-DD`; meses `YYYY-MM`. Mantén la identidad vendor + SKU + variante consistente en cada tienda. Las filas de ventas deben cubrir todos los meses de dos temporadas para que se certifique la cobertura. Una importación válida reemplaza los datos de demo de esa fuente. Archivos, evidencias y decisiones permanecen solo en memoria durante esa sesión del navegador; no se suben a GitHub ni a un servidor y se pierden al recargar la página.

La demo contiene productos y cifras inventados. No representa resultados de Corro ni Cavali.

## Conexiones pendientes

Esta versión ya acepta y analiza archivos normalizados de ambas tiendas. Aún falta conectar las APIs de BILL, Shopify Corro y Shopify Cavali, programar la detección de nuevas P.O. y el envío de correos. El acceso y las credenciales no están en este proyecto; para producción deben configurarse en un entorno servidor protegido, nunca en `app.js`.

Revisa [`INTEGRACIONES-PENDIENTES.md`](INTEGRACIONES-PENDIENTES.md) para el contrato de datos y los pasos. La reunión y los otros proyectos solicitados están en [`ALCANCE-REUNION.md`](ALCANCE-REUNION.md).
