<!--
Plantilla de un hallazgo. Copia el bloque una vez por hallazgo.
- Severidad: Crítica | Alta | Media | Baja | Informativa
- Categoría: una o varias del OWASP Top 10:2025 (A01…A10), la principal primero
- Confianza: alta (verificado en el código) | media (depende del despliegue o deducido) | baja (indicio)
- Las rutas son relativas a <paquete>/src/ salvo que se indique otra cosa
-->

### <N>. <Título corto en una línea>
**Severidad:** <Crítica|Alta|Media|Baja|Informativa> · **Categoría:** <A0X> · <A0Y> · **Confianza:** <alta|media|baja>

- **Ubicación:** `<fichero.ts>:<línea>`, `<fichero.ts>:<línea>-<línea>`
- **Justificación de la severidad:** <vector (red/local), privilegios necesarios (ninguno / cuenta auto-registrada / rol X), complejidad, impacto en C/I/D; equivalente CVSS aproximado si aplica>
- **Descripción:** <qué hace mal el código y por qué es un problema>
- **Explotación:** <escenario concreto y reproducible; incluye la petición HTTP de ejemplo>
  ```
  <MÉTODO> /api/v1/<ruta>
  Authorization: Bearer <token>
  {"campo":"valor"}
  ```
- **Corrección:** <cambio recomendado, concreto: middleware, validación, configuración, versión>

<!--
Al final del informe, añade una sección:

## Controles revisados sin problemas
- **A0X:** <qué se comprobó y por qué está bien, con fichero:línea si aplica>
-->
