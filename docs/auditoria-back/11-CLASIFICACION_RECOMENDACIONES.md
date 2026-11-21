# 11. Clasificación de recomendaciones

## A. Problemas reales que deben corregirse

Deficiencias comprobadas o riesgos suficientemente fundamentados:

HB-01, HB-02, HB-03, HB-05, HB-06, HB-08, HB-09, HB-11, HB-13, y las
decisiones de HB-04 y HB-07.

## B. Mejoras recomendables

Aportan valor real, pero no son urgentes ni bloquean el funcionamiento:

HB-10, HB-12, HB-14, HB-15, HB-16, HB-17, HB-18, HB-19 y HB-20.

## C. Mejoras prematuras o innecesarias

| Idea | Por qué no conviene ahora |
|---|---|
| Redis o caché de consultas | Con unas 150 causas y 9 usuarios, las consultas actuales tardan milisegundos y el ordenamiento en memoria es trivial |
| Cola de mensajes, outbox, event sourcing | Los eventos solo coordinan con Drive, que ya es tolerante a fallas. Con la conciliación diaria de HB-10, perder un evento cuesta un día de retraso |
| CQRS formal para `reporting` | ADR-002 ya separa lectura y escritura de la forma más simple posible |
| Circuit breaker para Drive y Gmail | El volumen de llamadas es bajo; los timeouts y los tres reintentos alcanzan |
| Microservicios, Kubernetes | Un proceso, presupuesto nulo y un equipo en formación: es costo sin beneficio |
| Repositorios genéricos o una interfaz por clase | Los puertos que existen responden a necesidades reales; agregar más sube la carga cognitiva sin beneficio |
| Unificar los dos mecanismos de autorización | Funcionan y están testeados; documentar la matriz alcanza (HB-20) |
| Partir la entidad `Case` | Las subclases por fuero ya reparten la variación; partirla ahora agrega mapeos sin resolver un problema actual |
| Sentry o un agregador de logs | Transfiere datos fuera del país y no resuelve la falta de alerta más importante, que se cubre con HB-01 |
