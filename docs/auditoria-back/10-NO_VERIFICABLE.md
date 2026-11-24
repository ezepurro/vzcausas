# 10. Aspectos no verificables

| Aspecto | Por qué no se pudo verificar |
|---|---|
| Resultado de las 28 suites de integración y de la prueba de humo | Docker no estaba disponible en el entorno de la auditoría |
| Configuración de Google Cloud: estado de publicación de la pantalla de consentimiento, verificación de la app, cuenta autorizada | Requiere acceso a la consola de Google |
| Vigencia del refresh token de producción | No hay despliegue; no se leyeron secretos |
| Hosting de producción: HTTPS, proxy, memoria disponible, respaldos | No hay despliegue productivo (`README.md:217`) |
| Valores reales de `.env` | No se leyeron a propósito, para no exponer secretos |
| Cómo muestra el frontend los archivos descargados | Fuera del alcance (relevante para HB-12) |
| Corrección jurídica de las reglas de plazos y prescripción | Requiere al equipo jurídico del estudio (HB-07) |
| Obligaciones de retención y conservación de datos bajo la Ley 25.326 y las normas del Colegio de Abogados | Requiere asesoramiento legal |
| Comportamiento bajo carga | No hay requisitos ni pruebas de rendimiento; a esta escala no se consideran necesarios antes de producción |
| Edición vigente del OWASP Top 10 | Se usó la 2025 sin verificar en línea si hay una posterior |
