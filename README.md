# CC Simulator

Juego web para practicar inglés de call center: el alumno hace de agente, escribiendo o hablando con el micrófono; una IA hace de cliente y le contesta en voz alta. Al terminar cada llamada recibe un puntaje, sus errores corregidos y frases más profesionales. Gana XP, CC Coins, insignias y puestos en el ranking.

Los requisitos y el plan están en [docs/requisitos.md](docs/requisitos.md). Este repositorio implementa la versión 1 (tareas 1 a 12) y la voz en la llamada, primera parte de la fase 2. Los cambios de cada versión están en [docs/versiones](docs/versiones/README.md); la actual es la [1.2.0](docs/versiones/v1.2.0.md).

## Cómo funciona

| 1. Take the call                                                                                                 | 2. Get corrected                                                                                            | 3. Level up                                                                                    |
| ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| ![La llamada](public/media/how-it-works/step-1.png)                                                              | ![La evaluación](public/media/how-it-works/step-2.png)                                                      | ![Las recompensas](public/media/how-it-works/step-3.png)                                       |
| El cliente de IA llama con un problema real. El alumno lo saluda, verifica su identidad y lo resuelve en inglés. | Al colgar recibe un puntaje en 5 categorías, la checklist del protocolo y cada error junto a su corrección. | Gana XP y CC Coins, mantiene la racha, consigue insignias y desbloquea clientes más difíciles. |

Videos (también están en la página de inicio y en `/how-it-works`):

- **Animación con Three.js** (28 s): [MP4](public/media/videos/how-it-works.mp4) · [WebM](public/media/videos/how-it-works.webm)
- **Una llamada real, de principio a fin** (1 min 20 s): [MP4](public/media/videos/gameplay.mp4) · [WebM](public/media/videos/gameplay.webm)

[![Resultados de una llamada](public/media/videos/gameplay-poster.png)](public/media/videos/gameplay.mp4)

| Llamada en curso                              | Correcciones                                              | Panel del profesor                                                      |
| --------------------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------- |
| ![Llamada](public/media/screenshots/call.png) | ![Correcciones](public/media/screenshots/corrections.png) | ![Progreso de un alumno](public/media/screenshots/teacher-progress.png) |

Todas las capturas están en `public/media/screenshots/`. Para regenerar imágenes y videos: `npm run media` (ver [v1.1.0](docs/versiones/v1.1.0.md#npm-run-media)).

## Puesta en marcha local

Requisitos: Node.js 22 y Docker Desktop.

```bash
npm install                 # también genera el cliente de Prisma
cp .env.example .env        # en Windows: copy .env.example .env
npm run db:up               # PostgreSQL 17 en Docker (bases ccsim y ccsim_test)
npm run db:migrate          # aplica las migraciones
npm run db:seed             # academia General, super admin, código de prueba, 10 escenarios, 8 insignias
npm run dev                 # http://localhost:3000
```

Sin clave de IA, pon `AI_PROVIDER="mock"` en `.env`: la app funciona entera con un cliente y un evaluador simulados, sin costo. Para usar Claude, pon `AI_PROVIDER="anthropic"` y `ANTHROPIC_API_KEY`.

### Usuarios de prueba

| Qué                     | Cómo                                                                                                                                                                                                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Super admin             | `SUPERADMIN_USERNAME` / `SUPERADMIN_PASSWORD` del `.env` (por defecto `admin`)                                                                                                                                                                                                                               |
| Registrarse como alumno | Código `SEED_TEST_INVITE_CODE` (por defecto `WELCOME-2026`), academia General                                                                                                                                                                                                                                |
| Datos de demostración   | `npm run db:seed:demo` crea "Academia Demo" con `profe.demo` y 5 alumnos (`ana.demo`, `bruno.demo`, …), contraseña `Demo-pass-2026`. Ana tiene 4 llamadas donde la gramática mejora; `junior.demo` está a 20 XP de desbloquear el nivel 2. El script se puede repetir: borra y recrea los usuarios `*.demo`. |

## Scripts

| Script                                  | Qué hace                                                                                                      |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `npm run dev` / `build` / `start`       | Next.js                                                                                                       |
| `npm run lint` · `typecheck` · `format` | ESLint, TypeScript, Prettier                                                                                  |
| `npm test`                              | Vitest: pruebas unitarias + de integración (necesita la base de Docker)                                       |
| `npm run test:unit`                     | Solo la lógica pura del juego, sin base de datos                                                              |
| `npm run test:e2e`                      | Playwright: compila la app, la levanta en el puerto 3100 con la base `ccsim_test` y la IA simulada            |
| `npm run db:studio`                     | Prisma Studio                                                                                                 |
| `npm run media`                         | Regenera las capturas y los videos de `public/media` con datos de demostración y la IA simulada (unos 20 min) |

Las pruebas nunca llaman a un modelo real (RNF-08). Las de integración y las de Playwright borran y recrean la base `ccsim_test`; el código se niega a hacerlo con cualquier base cuyo nombre no termine en `_test`.

## Arquitectura

```
src/
  app/                    páginas (App Router) y server actions
    (auth)/               login, registro con código, cambio de contraseña
    (app)/                zona privada: dashboard, play, call/[id], history, leaderboard, profile, teacher, admin
    api/calls/[id]/messages   POST: turno del agente (escrito o hablado) → respuesta del cliente en streaming
    api/auth/[...all]     Better Auth
    how-it-works/         página pública con la animación y los videos
  components/
    how-it-works/         animación de Three.js (línea de tiempo, escena, reproductor)
  lib/
    game/                 reglas puras: puntaje, XP, rangos, rachas, insignias, rankings, fechas por zona horaria
    ai/                   modelos (AI SDK), prompt del cliente, evaluador, traductor, precios, modelo simulado
    calls/engine.ts       motor de llamadas por turnos de texto; guarda si cada turno fue escrito o hablado (RNF-06)
    voice/                voz en el navegador: pulsar para hablar, voz del cliente, elección de voz
    services/             registro, evaluación, recompensas, rankings, gestión de profesor/admin
    permissions.ts        reglas de autorización
    session.ts            capa de acceso al usuario actual (todas las páginas y acciones pasan por aquí)
prisma/                   esquema, migraciones, seed y seed de demostración
public/media/             capturas, imágenes fijas de la animación y videos (generados con npm run media)
docs/versiones/           un archivo por versión con sus cambios
tests/unit · tests/integration · tests/e2e · tests/media
```

Puntos clave:

- **Puntaje en el servidor (RF-15, RNF-02):** Sonnet devuelve un JSON validado con zod; el servidor limita cada categoría a 0–100 y calcula el total con los pesos fijos. La transcripción va entre etiquetas `<transcript>`, cada mensaje en una sola línea y sin `<`/`>`, con la instrucción de tratarla como datos.
- **Límites (RNF-03):** el límite diario y el de 20 mensajes se comprueban dentro de transacciones con bloqueo de fila, así que dos pestañas a la vez no los saltan. El límite diario se lee de la academia en cada llamada, por eso un cambio se aplica de inmediato.
- **Sin tareas programadas:** las llamadas sin actividad por 30 minutos se marcan como abandonadas al consultar o escribir; los rankings suman `xp_events` del período; "Top 3" se revisa con la semana anterior en cada evaluación.
- **Recompensas una sola vez:** cada evaluación se "reclama" (`rewarded_at`) antes de dar XP, en la misma transacción.
- **Costos (RF-28):** cada turno del cliente, evaluación (incluidos los intentos fallidos) y traducción suma tokens y costo a la llamada.

## IA y proveedor intercambiable (RNF-05)

| `AI_PROVIDER` | Uso                                                                                                                                                         |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `anthropic`   | `claude-haiku-5-5` (cliente y traducción) y `claude-sonnet-5-5` (evaluación). Requiere `ANTHROPIC_API_KEY`.                                                 |
| `gateway`     | Vercel AI Gateway. Los modelos se eligen con `AI_CUSTOMER_MODEL`, `AI_EVALUATOR_MODEL`, `AI_TRANSLATOR_MODEL` (por ejemplo `google/gemini-2.5-flash-lite`). |
| `mock`        | Modelos simulados, sin red ni costo.                                                                                                                        |

Los precios usados para el panel de costos están en `src/lib/ai/pricing.ts`.

## Voz en la llamada (v1.2.0)

- **Hablar:** el alumno toca el micrófono, habla y lo vuelve a tocar para enviar. El navegador convierte la voz en texto con la Web Speech API (`src/lib/voice/push-to-talk.ts`). La app recibe solo el texto y nunca guarda audio.
- **Escuchar:** la respuesta del cliente se lee en voz alta frase por frase con `speechSynthesis` mientras llega (`src/lib/voice/customer-voice.ts`). Se usa la voz en inglés más natural del navegador (`src/lib/voice/voices.ts`) y la velocidad depende del nivel. El alumno puede silenciarla.
- **Evaluación:** los turnos hablados se guardan con `call_messages.input_mode = 'voice'` y el evaluador los recibe como `AGENT (spoken)`. En ellos no califica la puntuación, las mayúsculas ni la ortografía.
- **Costo:** ninguno extra; la voz no llama a la IA.
- El chat de texto sigue disponible siempre. El micrófono necesita `localhost` o HTTPS.

| Navegador             | Hablar                                                                           | Escuchar al cliente                     |
| --------------------- | -------------------------------------------------------------------------------- | --------------------------------------- |
| Chrome (PC y Android) | Sí; el audio pasa por Google                                                     | Sí, normalmente con "Google US English" |
| Safari (Mac y iPhone) | Sí, con el Dictado del sistema activado; el audio pasa por Apple                 | Sí                                      |
| Edge                  | A veces: tiene la API, pero su soporte es irregular; el audio pasa por Microsoft | Sí, con sus voces "Natural"             |
| Firefox               | No: el micrófono no aparece y se escribe                                         | Sí                                      |

Las pruebas nunca usan micrófono ni altavoces: `tests/unit/voice.test.ts` y `tests/e2e/voice-call.spec.ts` los reemplazan por simulaciones. Detalle, mediciones y limitaciones en [v1.2.0](docs/versiones/v1.2.0.md).

## Despliegue en Vercel con Neon (tarea 4)

Esto necesita tus cuentas, así que no está hecho:

1. Sube el repositorio a GitHub e impórtalo en Vercel.
2. En el proyecto de Vercel: **Storage → Marketplace → Neon** y conéctalo. Vercel crea `DATABASE_URL` (con pooling) y `DATABASE_URL_UNPOOLED`; las migraciones usan la segunda.
3. Variables de entorno: `BETTER_AUTH_SECRET` (32+ caracteres aleatorios), `BETTER_AUTH_URL` (la URL de producción), `AI_PROVIDER=anthropic`, `ANTHROPIC_API_KEY`, `SUPERADMIN_USERNAME`, `SUPERADMIN_PASSWORD`.
4. Vercel ejecuta `npm run vercel-build`, que corre `prisma migrate deploy` antes de compilar.
5. La primera vez, ejecuta el seed contra Neon desde tu equipo: `DATABASE_URL="<url sin pooling>" npm run db:seed`.
6. Pruebas contra una URL de preview: `E2E_BASE_URL=https://<preview>.vercel.app E2E_INVITE_CODE=<código válido> npx playwright test tests/e2e/auth.spec.ts tests/e2e/home.spec.ts`.

Los encabezados de seguridad están en `next.config.ts` (X-Frame-Options, HSTS, nosniff, Referrer-Policy, Permissions-Policy y `frame-ancestors`).

## Decisiones tomadas para las preguntas pendientes

| #   | Pregunta (sección 11)        | Decisión                                                                                                                                           | Cómo cambiarla                                                                   |
| --- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 1   | Idioma de la interfaz        | **Inglés**, por inmersión (rangos, insignias y llamadas ya están en inglés). El botón "Traducir al español" y la vista traducida están en español. | Los textos están en los componentes; pasar a español o a i18n no toca la lógica. |
| 2   | Zona horaria de los rankings | **Una por academia** (`academies.timezone`), como pide la tarea 9. El ranking global usa la zona de la academia de quien lo mira.                  | Editable por academia en el panel de admin.                                      |
| 3   | Material de rúbrica          | **Rúbrica estándar** de la sección 8.                                                                                                              | Prompt en `src/lib/ai/evaluator.ts`.                                             |

## Diferencias con el documento de requisitos

- `generateObject` está obsoleto en AI SDK 7; la evaluación usa `generateText` con `Output.object` y el mismo esquema zod. El comportamiento es el mismo.
- La contraseña no está en `users.password_hash` sino en `accounts.password` (tabla de Better Auth, hash scrypt). Better Auth exige un email: se guarda uno sintético (`<usuario>@users.ccsim.invalid`) que nunca se muestra.
- Se añadieron `calls.academy_id` (para costos por academia), `calls.last_activity_at` (abandono), `evaluations.rewards` y `rewarded_at` (aviso de recompensas e idempotencia) y la tabla `notifications` (avisos de rango e insignias, RF-25).
- El bono de primera llamada del día se registra en `xp_events` con `source = streak`. Las insignias dan XP (`source = badge`) y monedas.
- La primera llamada del día solo da los 25 XP si la llamada tiene 4 o más mensajes, para que no se pueda ganar XP con llamadas vacías.
- Se permite una sola llamada abierta a la vez por alumno.
- El caché de prompts (mencionado como ahorro en el Anexo A) todavía no está activado.
- La voz a texto y el texto a voz estaban en la fase 3. Se adelantaron a la fase 2 (v1.2.0) y usan el navegador, así que no tienen el costo extra que preveía el Anexo A. Los acentos y la evaluación de pronunciación siguen pendientes.
