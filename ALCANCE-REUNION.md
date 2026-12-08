# Alcance solicitado en la reunión

El proyecto de esta carpeta es **P.O. Intelligence**, independiente del dashboard Purchase.

## Proyecto principal

Al cargar una P.O., revisar vendor y cada SKU/color/talla contra hasta dos años/temporadas de ventas, inventario y otras P.O. abiertas. Comenzar validando las últimas tres órdenes. Mostrar qué cantidades están muy por encima o debajo del promedio, cuáles variantes con demanda quedaron fuera y posibles señales externas (búsquedas, promociones, competidores y clima). El resultado debe ser breve: menos de dos minutos de lectura. El flujo pedido es revisión inicial por Cecilia y luego envío a Tatum. La demora indicada en la conversación fue entre dos y veinticuatro horas, pendiente de acuerdo.

El proyecto de esta carpeta entrega el dashboard con datos demo, comparación por tienda, usuario, resumen, evidencias manuales, exportación y guía para actualizar desde GitHub web. Se incorporó Google Sign-In y el mismo modelo de permisos de Purchase: User Access Registry en Google Sheets, permisos por reporte y tienda, y bitácora de acceso. El extractor Shopify y la GitHub Action semanal están programados desde el 15 de diciembre de 2026 y requieren repositorio privado. BILL automático, disparadores de P.O. y correo siguen pendientes.

## Otros proyectos que mencionó Ceci

| Proyecto | Alcance | Encaje con extracción tipo Purchase |
|---|---|---|
| Sales by Channel | Validar y actualizar ventas de la semana anterior y enviar un reporte corto a Nicole y Cecilia en horario razonable. | Sí; Shopify más una programación y correo. |
| Alarmas de gross profit | Revisar órdenes bajo 20% de margen, fechas y Shopify Collective/upsell antes del correo semanal a Cecilia. | Sí; requiere validar regla y casos de margen. |
| Purchase · inventario y costos | Terminar cobertura/valoración y depurar costos vacíos o cero, excluyendo Gift Cards que no deben añadir ruido. | Sí; extensión directa del extractor Shopify de Purchase. |
| Emails de comisiones | First review el 16, final review el día 1 y solicitud de confirmación el 5 a Nicole y Cecilia. Cecilia remite el cierre a Micaela. | Parcial; identificar y validar primero la fuente/cálculo existente. |
| Limpieza de catálogo inactivo | Detectar productos activos sin stock durante un plazo acordado; dejarlo para después y revisar la lista antes de actuar. | Sí; usa historial de inventario y necesita aprobación humana. |

No se automatizan ni envían correos desde esta versión.
