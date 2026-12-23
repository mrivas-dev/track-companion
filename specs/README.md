# Specs — Track Companion v1

Specs de producto derivadas del PRD v1, del [glosario](../GLOSSARY.md) y de los [ADR 0001–0009](../docs/adr/). Siguen el formato de [GitHub Spec Kit](https://github.com/github/spec-kit): el *qué* y el *por qué*; el *cómo* técnico va en `/speckit.plan`.

Tracker: [#3 Track Companion v1](https://github.com/mrivas-dev/track-companion/issues/3)

| Spec | Issue | Entrega | ADR |
|------|-------|---------|-----|
| [001-trazado-y-version](001-trazado-y-version/spec.md) | [#4](https://github.com/mrivas-dev/track-companion/issues/4) | Geometría jugable, meta, sectores, versión calculada | 0003, 0004, 0005 |
| [002-jugar-tanda](002-jugar-tanda/spec.md) | [#5](https://github.com/mrivas-dev/track-companion/issues/5) | Recorrer la pista, cronometrar, penalizar salidas | 0006, 0007 |
| [003-sesion-embebida](003-sesion-embebida/spec.md) | [#6](https://github.com/mrivas-dev/track-companion/issues/6) | Iframe, visitante vs piloto, token de corta duración | 0002, 0009 |
| [004-guardar-y-validar-vueltas](004-guardar-y-validar-vueltas/spec.md) | [#7](https://github.com/mrivas-dev/track-companion/issues/7) | Persistir vueltas y recalcular salidas en el servidor | 0004, 0005, 0008 |
| [005-ranking-por-pista](005-ranking-por-pista/spec.md) | [#8](https://github.com/mrivas-dev/track-companion/issues/8) | Clasificación por tiempo corregido, versión vigente | 0001, 0002, 0004, 0006 |
| [006-fantasmas](006-fantasmas/spec.md) | [#9](https://github.com/mrivas-dev/track-companion/issues/9) | Vueltas destacadas y mejor vuelta propia | 0004, 0006 |

Orden de implementación sugerido: 001 → 002 → 003 → 004 → 005 → 006. 002 se puede jugar sin sesión (visitante). 003 habilita 004. 005 y 006 necesitan vueltas guardadas.

Constituion: [`.specify/memory/constitution.md`](../.specify/memory/constitution.md).
