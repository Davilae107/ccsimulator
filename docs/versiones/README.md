# Versiones de CC Simulator

Cada versión tiene su propio archivo con el detalle de los cambios. La versión actual también aparece en `package.json` y en el pie de la página de inicio.

| Versión | Fecha | Resumen |
|---|---|---|
| [1.2.0](v1.2.0.md) | 3 dic 2026 | Voz en la llamada: el alumno habla con el micrófono y el cliente responde en voz alta |
| [1.1.0](v1.1.0.md) | 19 nov 2026 | Animación "Cómo funciona" con Three.js, videos, capturas de pantalla y `npm run media` |
| [1.0.0](v1.0.0.md) | 19 nov 2026 | MVP: tareas 1 a 12 de [requisitos.md](../requisitos.md) |

## Cómo agregar una versión

1. Sube la versión en `package.json` siguiendo [SemVer](https://semver.org/lang/es/): parche (1.1.**1**) para correcciones, menor (1.**2**.0) para funciones nuevas compatibles, mayor (**2**.0.0) para cambios que rompen algo (por ejemplo una migración que exige pasos manuales).
2. Copia la plantilla de abajo en `docs/versiones/vX.Y.Z.md` y complétala.
3. Agrega la fila en la tabla de arriba, la más nueva primero.

```markdown
# vX.Y.Z · <título corto>

> Fecha: AAAA-MM-DD · Versión anterior: [vA.B.C](vA.B.C.md)

## Resumen
Una o dos frases: qué cambia para quien usa la app.

## Nuevo
## Cambios
## Correcciones
## Base de datos y migraciones
Migraciones nuevas y si requieren pasos manuales. "Ninguna" si no hay.
## Dependencias
## Cómo probarlo
## Limitaciones conocidas
```
