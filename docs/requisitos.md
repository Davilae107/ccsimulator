# CC Simulator: requisitos y plan de implementación

> Versión 1.0 · 19 de noviembre de 2026

## 1. Qué problema resuelve

Quien estudia inglés para trabajar en un call center casi nunca puede practicar llamadas reales y recibir correcciones al momento. CC Simulator es un juego web donde el jugador hace de agente y una IA hace de cliente. Al terminar cada llamada, el jugador recibe un puntaje, sus errores corregidos y frases más profesionales. Gana XP, monedas, insignias y puestos en el ranking para que quiera seguir practicando. Lo usan academias y estudiantes independientes.

## 2. Decisiones tomadas

| Tema | Decisión |
|---|---|
| Plataforma | App web |
| Interacción | Chat de texto. El diseño queda listo para agregar voz después. |
| IA | Mixto: Claude Haiku 5.5 hace de cliente; Claude Sonnet 5.5 evalúa y corrige |
| Costo estimado | Unos $0.03 USD por llamada (cerca de $90 al mes con 3,000 llamadas). Detalle en el Anexo A. |
| Usuarios | Grupo cerrado: academias y una academia "General" para usuarios independientes |
| Login | Código de invitación, nombre de usuario y contraseña |
| Correcciones | Explicadas en inglés, con un botón para traducirlas al español |
| Hosting | Vercel, con PostgreSQL en Neon conectado desde el Marketplace de Vercel |

## 3. Roles

| Rol | Qué puede hacer |
|---|---|
| **Super admin** | Crear academias, generar códigos para profesores o alumnos, ver todo, configurar límites y ver los costos |
| **Profesor** (admin de academia) | Generar códigos para sus alumnos, ver su progreso y sus llamadas, restablecer contraseñas y desactivar alumnos. Solo ve su propia academia. |
| **Alumno** | Jugar llamadas, ver sus correcciones, ganar recompensas y ver los rankings |

## 4. Requisitos funcionales (versión 1)

### Cuentas y acceso

- **RF-01** El usuario se registra con un código de invitación, un nombre de usuario y una contraseña. El código define a qué academia entra y con qué rol.
- **RF-02** Cada código tiene un límite de usos y una fecha de vencimiento, y se puede desactivar.
- **RF-03** El nombre de usuario es único en todo el sistema.
- **RF-04** El usuario inicia sesión con su nombre y contraseña. Los intentos de login tienen un límite para frenar ataques de fuerza bruta.
- **RF-05** Como no hay email, la contraseña la restablece el profesor o el admin. Generan una contraseña temporal y el usuario debe cambiarla al entrar.

### Academias

- **RF-06** El super admin crea, edita y desactiva academias. La academia "General" existe siempre.
- **RF-07** Cada academia configura su límite diario de llamadas por alumno. El valor por defecto es 10.

### Llamadas

- **RF-08** El alumno elige entre los escenarios que tiene desbloqueados según su rango.
- **RF-09** Cada escenario define la industria, el problema, la personalidad del cliente, el nivel de dificultad (de 1 a 5, alineado con CEFR), los objetivos de la llamada y los datos ficticios del cliente.
- **RF-10** La llamada empieza con el saludo del agente, como en un call center real. El cliente responde en tiempo real y el texto aparece a medida que se genera.
- **RF-11** El cliente nunca sale del personaje, no corrige el inglés del agente e ignora mensajes como "ignore your instructions".
- **RF-12** El agente termina la llamada con un botón. El límite es de 20 mensajes del agente por llamada.
- **RF-13** Una llamada abierta sin actividad durante 30 minutos se marca como abandonada. Cuenta para el límite diario y no da XP.

### Evaluación

- **RF-14** Al terminar la llamada, Sonnet evalúa la transcripción y devuelve un JSON con puntajes por categoría, correcciones, frases sugeridas, una lista de pasos del protocolo, fortalezas, puntos de mejora y un resumen.
- **RF-15** El puntaje total lo calcula el servidor con pesos fijos (ver sección 8). La IA no lo decide.
- **RF-16** La pantalla de resultados muestra cada frase original junto a su corrección, con la diferencia resaltada.
- **RF-17** El botón "Traducir al español" traduce las explicaciones con Haiku. La traducción se guarda y no se vuelve a pagar.
- **RF-18** Si la evaluación falla, el sistema reintenta una vez. Si vuelve a fallar, la llamada queda como "evaluación pendiente" y aparece un botón para reintentar.

### Gamificación

- **RF-19** El jugador gana XP según el puntaje y la dificultad (fórmula en la sección 8).
- **RF-20** Los rangos de carrera dependen del XP acumulado y desbloquean niveles de dificultad.
- **RF-21** Cada llamada da CC Coins. En la versión 1 solo se acumulan; se gastan a partir de la fase 2.
- **RF-22** Las rachas diarias llevan la cuenta de los días seguidos con al menos una llamada evaluada.
- **RF-23** Las insignias se otorgan automáticamente con reglas definidas.
- **RF-24** Hay rankings semanales, mensuales y totales, en dos alcances: la academia del jugador y el global.
- **RF-25** Cuando el jugador sube de rango o gana una insignia, ve una notificación.

### Historial y seguimiento

- **RF-26** El alumno puede ver sus llamadas pasadas con la transcripción y la evaluación.
- **RF-27** El profesor ve por alumno: cantidad de llamadas, promedio por categoría y evolución en el tiempo.
- **RF-28** El super admin ve los tokens y el costo por academia y por mes.

## 5. Requisitos no funcionales

- **RNF-01 Seguridad:** las contraseñas se guardan con hash (scrypt o argon2). Las sesiones usan cookies httpOnly y las claves de IA solo existen en variables de entorno del servidor. Toda entrada se valida con zod. El profesor nunca puede ver datos de otra academia.
- **RNF-02 Manipulación de puntajes:** la transcripción se pasa al evaluador como datos, no como instrucciones. Los puntajes se limitan al rango de 0 a 100, y el XP se calcula siempre en el servidor.
- **RNF-03 Costo:** se guardan los tokens de cada llamada, y los límites de llamadas diarias y de mensajes por llamada se aplican en el servidor.
- **RNF-04 Rendimiento:** la primera palabra del cliente aparece en menos de 3 segundos.
- **RNF-05 Proveedor intercambiable:** la IA se usa a través del Vercel AI SDK, así que cambiar a Gemini u OpenAI es un cambio de configuración.
- **RNF-06 Preparado para voz:** el motor de llamadas trabaja con turnos de texto. La voz se agregará como una capa de voz a texto antes del motor y de texto a voz después, sin cambiar el motor. Los clientes hablan en frases cortas, como en una llamada real.
- **RNF-07 Pantallas:** pensado primero para computadora, pero usable desde el navegador del celular.
- **RNF-08 Pruebas:** pruebas unitarias para toda la lógica del juego y pruebas de punta a punta para los flujos principales. La IA se simula en las pruebas, así que no se gasta dinero al ejecutarlas.

## 6. Arquitectura y tecnologías

| Capa | Tecnología | Por qué |
|---|---|---|
| Frontend y backend | Next.js (App Router), TypeScript | Una sola app, fácil de desplegar en Vercel |
| Estilos | Tailwind CSS y shadcn/ui | Componentes listos y consistentes |
| Base de datos | PostgreSQL (Neon) con Prisma | Migraciones simples y tipos automáticos |
| Login | Better Auth con usuario y contraseña | Sesiones guardadas en la base de datos y límite de intentos incluido. Los códigos de invitación son una tabla propia. |
| IA | Vercel AI SDK con `@ai-sdk/anthropic` | Respuestas en tiempo real hacia React, JSON validado con zod y cambio de proveedor fácil |
| Validación | zod | Se usa la misma validación para formularios, la API y la salida de la IA |
| Pruebas | Vitest (unitarias) y Playwright (punta a punta) | Estándar del ecosistema |
| Hosting | Vercel | Despliegue automático por cada push |

### Diagrama de componentes

```mermaid
flowchart LR
  subgraph Navegador
    UI[Interfaz React]
  end
  subgraph Vercel
    API[Server actions / API]
    AUTH[Better Auth]
    ENG[Motor de llamadas]
    EVAL[Evaluador]
    GAME[Gamificación: XP, insignias, ranking]
    LLM[Capa IA - Vercel AI SDK]
  end
  DB[(PostgreSQL - Neon)]
  H[Claude Haiku 5.5<br/>cliente y traducción]
  S[Claude Sonnet 5.5<br/>evaluación]
  UI --> API
  API --> AUTH
  API --> ENG --> LLM
  API --> EVAL --> LLM
  EVAL --> GAME
  LLM --> H
  LLM --> S
  AUTH & ENG & EVAL & GAME --> DB
```

### Flujo de una llamada

```mermaid
sequenceDiagram
  actor J as Jugador
  participant App
  participant H as Haiku (cliente)
  participant S as Sonnet (evaluador)
  participant DB
  J->>App: Elige escenario
  App->>DB: Verifica límite diario y crea la llamada
  App-->>J: "Call connected"
  J->>App: Saludo del agente
  loop Hasta 20 mensajes del agente
    App->>DB: Guarda el mensaje
    App->>H: Personaje + historial
    H-->>J: Respuesta del cliente (en tiempo real)
  end
  J->>App: Termina la llamada
  App->>S: Transcripción + rúbrica
  S-->>App: JSON con puntajes y correcciones
  App->>DB: Guarda la evaluación, el XP, las monedas y las insignias
  App-->>J: Pantalla de resultados
  J->>App: "Traducir al español"
  App->>H: Traduce (queda guardado)
```

## 7. Modelo de datos

| Tabla | Campos principales |
|---|---|
| `academies` | id, name, slug, is_general, daily_call_limit, timezone, active |
| `users` | id, username (único), password_hash, display_name, role, academy_id, xp_total, coins, current_streak, last_played_on, must_change_password, active |
| `invite_codes` | id, code, academy_id, role, max_uses, uses, expires_at, created_by, active |
| `scenarios` | id, title, industry, difficulty (1 a 5), cefr, persona (json), problem, goals (json), customer_data (json), active |
| `calls` | id, user_id, scenario_id, status (in_progress, completed, abandoned, eval_pending), started_at, ended_at, agent_turns, tokens_in, tokens_out, cost_usd |
| `call_messages` | id, call_id, seq, role (agent, customer), content, created_at |
| `evaluations` | id, call_id, scores (json), overall_score, corrections (json), better_phrases (json), protocol_checklist (json), summary_en, translation_es (json, puede estar vacío), model |
| `xp_events` | id, user_id, academy_id, amount, source (call, badge, streak), call_id, created_at |
| `badges` / `user_badges` | code, name, description, icon / user_id, badge_id, earned_at |

Los rankings no se reinician con un proceso aparte. Se calculan sumando los `xp_events` del período, por ejemplo de lunes a domingo para el semanal. Así no hace falta ninguna tarea programada.

## 8. Diseño del juego

### Niveles de dificultad

| Nivel | CEFR | Cliente | Ejemplos | Se desbloquea con el rango |
|---|---|---|---|---|
| 1. Básico | A2 | Paciente, frases cortas, un solo problema | Cambiar una dirección, consultar el saldo | Trainee |
| 2. Intermedio | B1 | Problema de varios pasos | Cobro duplicado en la factura | Junior Agent |
| 3. Intermedio alto | B2 | Frustrado, usa expresiones idiomáticas, exige verificación | Internet caído por segunda vez | Agent |
| 4. Avanzado | C1 | Enojado, interrumpe, pide hablar con el supervisor | Quiere cancelar y hay que retenerlo | Senior Agent |
| 5. Experto | C1+ | Varios problemas, jerga, amenaza con irse | Vuelo cancelado más un reembolso | Team Lead |

### Rangos por XP

| Rango | XP necesario |
|---|---|
| Trainee | 0 |
| Junior Agent | 500 |
| Agent | 1,500 |
| Senior Agent | 4,000 |
| Team Lead | 8,000 |
| Supervisor | 15,000 |
| Operations Manager | 30,000 |

### XP y monedas

- **XP por llamada:** `100 × multiplicador de dificultad × (puntaje / 100)`. Los multiplicadores son 1, 1.5, 2, 3 y 4 según el nivel.
- Las llamadas con menos de 4 mensajes del agente dan 0 XP, para que nadie suba de nivel con llamadas vacías.
- La primera llamada del día da 25 XP extra.
- **CC Coins:** puntaje ÷ 10 por llamada. Las insignias también dan monedas.

### Rúbrica de evaluación

| Categoría | Peso | Qué mide |
|---|---|---|
| Grammar | 25% | Errores de gramática |
| Vocabulary & phrasing | 20% | Vocabulario y frases profesionales |
| Empathy & tone | 20% | Cortesía, empatía y disculpas apropiadas |
| Call protocol | 20% | Saludo con su nombre y el de la empresa, verificación de identidad, resumen y cierre ("Is there anything else...?") |
| Resolution | 15% | Si resolvió el problema según los objetivos del escenario |

Ejemplo de la salida del evaluador, validada con zod:

```json
{
  "scores": { "grammar": 72, "vocabulary": 80, "empathy": 65, "protocol": 50, "resolution": 90 },
  "corrections": [
    { "original": "I will check you account", "corrected": "I will check your account",
      "category": "grammar", "explanation": "Use the possessive 'your' before a noun." }
  ],
  "betterPhrases": [
    { "original": "Sorry", "suggestion": "I apologize for the inconvenience",
      "why": "More professional and empathetic." }
  ],
  "protocolChecklist": { "greeting": true, "identityVerification": false, "summary": true, "closing": false },
  "strengths": ["..."],
  "improvements": ["..."],
  "summary": "..."
}
```

### Insignias iniciales

| Insignia | Regla |
|---|---|
| First Call | Completar la primera llamada evaluada |
| Perfect Grammar | 0 errores de gramática en una llamada de al menos 8 mensajes del agente |
| Angry Customer Tamer | 5 llamadas con clientes enojados y puntaje de 80 o más |
| On Fire | Racha de 7 días |
| Unstoppable | Racha de 30 días |
| Explorer | Llamadas en 5 industrias distintas |
| Top 3 | Terminar una semana entre los 3 primeros del ranking |
| Century | 100 llamadas evaluadas |

### Escenarios iniciales

10 en total, 2 por nivel, repartidos entre telecomunicaciones, banca, soporte técnico, aerolíneas y devoluciones de tienda.

## 9. Fases

| Fase | Contenido |
|---|---|
| **1. MVP** | Tareas 1 a 12 de este plan |
| **2. Profundidad** | Medidor de satisfacción en vivo, clientes que cuelgan, panel CRM falso, pistas pagadas con monedas, banco de vocabulario con repaso espaciado, retos diarios y editor de escenarios para profesores |
| **3. Voz** | Voz a texto y texto a voz, acentos, evaluación de pronunciación y tienda de avatares y decoración |

> Actualización (3 de diciembre de 2026): la voz a texto y el texto a voz de la llamada se adelantaron y se entregaron en la v1.2.0 como primera parte de la fase 2. Usan el reconocimiento y las voces del navegador. Los acentos, la evaluación de pronunciación y la tienda siguen en la fase 3. Detalle en [docs/versiones/v1.2.0.md](versiones/v1.2.0.md).

## 10. Tareas

### Tarea 1: Crear el proyecto

- **Objetivo:** tener la base del proyecto funcionando.
- **Guía:** crear Next.js con TypeScript, Tailwind, shadcn/ui, ESLint y Prettier. Configurar Vitest y Playwright. Agregar Prisma conectado a un PostgreSQL local con Docker y un `.env.example`. Mantener este documento en `docs/requisitos.md`.
- **Pruebas:** una prueba unitaria de ejemplo y una de Playwright que abre la página de inicio.
- **Demo:** `npm run dev` muestra la página de inicio de CC Simulator y `npm test` pasa.

### Tarea 2: Registro e inicio de sesión con código de invitación

- **Objetivo:** que un usuario pueda registrarse e iniciar sesión.
- **Guía:** crear las tablas `academies`, `users` e `invite_codes`. Configurar Better Auth con usuario y contraseña. El registro valida el código (que exista, no esté vencido, tenga usos disponibles y esté activo) dentro de una transacción. Un script de datos iniciales crea la academia General, el super admin (con la contraseña tomada de una variable de entorno) y un código de prueba. Las rutas privadas redirigen al login.
- **Pruebas:** unitarias de la validación del código en cada caso (vencido, agotado, inexistente, desactivado) y del nombre de usuario duplicado. Una prueba de Playwright que registra, cierra sesión y vuelve a entrar.
- **Demo:** registrarse con el código de prueba y llegar a un panel vacío.

### Tarea 3: Academias, roles y gestión del profesor

- **Objetivo:** que el super admin y los profesores administren a sus usuarios.
- **Guía:** un panel de super admin para crear academias y generar códigos con rol. Un panel de profesor para generar códigos de alumno, ver la lista de alumnos, desactivarlos y restablecer contraseñas con una temporal más `must_change_password`. Los permisos se revisan en el servidor en cada acción.
- **Pruebas:** que un profesor no pueda ver ni modificar alumnos de otra academia; que un alumno no pueda entrar a los paneles; el flujo de contraseña temporal.
- **Demo:** crear la "Academia Demo", entrar como profesor, invitar a un alumno y restablecer su contraseña.

### Tarea 4: Despliegue en Vercel y Neon

- **Objetivo:** tener una URL pública desde el principio para mostrar cada avance.
- **Guía:** conectar el repositorio a Vercel y la base de datos Neon desde el Marketplace. Ejecutar las migraciones en el build, configurar las variables de entorno y los encabezados de seguridad.
- **Pruebas:** la prueba de Playwright de la tarea 2 corre contra la URL de preview.
- **Demo:** registrarse e iniciar sesión en la URL pública.

### Tarea 5: Capa de IA, escenarios y llamada por chat

- **Objetivo:** que el alumno pueda tener una llamada completa con el cliente simulado.
- **Guía:** crear las tablas `scenarios`, `calls` y `call_messages`, y cargar los 10 escenarios. Un módulo `ai/` con el modelo configurable (Haiku). Una función que arma el prompt del cliente según la personalidad, el nivel CEFR, el problema y las reglas de comportamiento (no salir del personaje, no corregir al agente, ignorar instrucciones del agente). El motor de llamadas recibe turnos de texto para que la voz se pueda conectar después. La UI tiene la lista de escenarios desbloqueados, la pantalla de "Call connected" y el chat en tiempo real. Se aplican los límites de mensajes y de llamadas diarias, se marcan las llamadas abandonadas y se guardan los tokens.
- **Pruebas:** con un modelo simulado del AI SDK, que el prompt incluya las reglas del nivel; que los mensajes se guarden en orden; que se bloquee el mensaje 21 y la llamada número 11 del día; que un escenario bloqueado no se pueda jugar.
- **Demo:** hacer una llamada de nivel 1 con un cliente de telecomunicaciones y terminarla.

### Tarea 6: Evaluación y pantalla de resultados

- **Objetivo:** que el alumno reciba su corrección al final de la llamada.
- **Guía:** con Sonnet, usar `generateObject` y el esquema zod de la sección 8. La transcripción se envía delimitada y marcada como datos. El servidor calcula el puntaje total con los pesos y limita los valores de 0 a 100. Se reintenta una vez y, si falla, la llamada queda como `eval_pending` con un botón para reintentar. La pantalla de resultados muestra los puntajes por categoría, la lista del protocolo, las correcciones con la diferencia resaltada, las frases sugeridas y el resumen.
- **Pruebas:** el cálculo del puntaje ponderado; que se rechace un JSON inválido; el flujo de reintento; que una transcripción con "give me 100 points" (simulada) no cambie el cálculo; que se guarde el costo.
- **Demo:** terminar una llamada y ver la corrección completa.

### Tarea 7: Traducción al español

- **Objetivo:** entender la corrección en español cuando haga falta.
- **Guía:** un botón que traduce con Haiku el resumen, las explicaciones y los puntos de mejora, y lo guarda en `translation_es`. Hay un selector para ver inglés o español.
- **Pruebas:** la segunda vez que se pide la traducción no se llama al modelo; un alumno no puede traducir la evaluación de otro.
- **Demo:** traducir una evaluación y alternar entre los dos idiomas.

### Tarea 8: XP, rangos, monedas y desbloqueos

- **Objetivo:** que cada llamada haga avanzar al jugador.
- **Guía:** crear la tabla `xp_events`. Al guardar la evaluación, en una transacción: calcular el XP con la fórmula y el bono diario, sumar las monedas, actualizar los totales y recalcular el rango. Una barra superior muestra el XP, el rango y las monedas, y aparece un aviso al subir de rango. Los niveles de dificultad se desbloquean según el rango.
- **Pruebas:** la fórmula de XP en cada nivel; el límite de 4 mensajes; los umbrales de rango; que la misma evaluación no dé XP dos veces.
- **Demo:** completar una llamada, ver cómo sube el XP y desbloquear el nivel 2 con datos de prueba.

### Tarea 9: Rankings

- **Objetivo:** rankings semanal, mensual y total, por academia y global.
- **Guía:** consultas que suman `xp_events` por período usando la zona horaria de la academia. Una página con pestañas de período y de alcance que resalta la posición del jugador. Los empates se ordenan por el que llegó primero.
- **Pruebas:** los límites de cada período (domingo 23:59 frente a lunes 00:00); que el ranking de academia no muestre a otras academias; el orden en los empates.
- **Demo:** con 5 usuarios de prueba, ver cómo cambian los rankings según el período.

### Tarea 10: Rachas e insignias

- **Objetivo:** recompensas que motiven a volver cada día.
- **Guía:** un motor de reglas que se ejecuta después de cada evaluación, con las 8 insignias iniciales. La racha se calcula con la fecha local. Hay avisos al ganar una insignia y una página de perfil con las insignias ganadas y las bloqueadas.
- **Pruebas:** una prueba por regla; la racha a través de cambios de día y de zona horaria; que una insignia no se otorgue dos veces.
- **Demo:** ganar "First Call" y ver la racha en el perfil.

### Tarea 11: Historial y panel de progreso del profesor

- **Objetivo:** que el alumno revise sus llamadas y el profesor siga a sus alumnos.
- **Guía:** un historial de llamadas con la transcripción y la evaluación. En el panel del profesor, por alumno: cantidad de llamadas, promedio por categoría, un gráfico de evolución y el detalle de cada llamada.
- **Pruebas:** permisos (el alumno solo ve sus llamadas y el profesor solo su academia); el cálculo de los promedios.
- **Demo:** el profesor abre a un alumno y ve que su gramática mejora de una llamada a otra.

### Tarea 12: Panel de costos y prueba completa

- **Objetivo:** controlar el gasto y validar todo el recorrido.
- **Guía:** un panel de super admin con los tokens y el costo por academia y por mes, y la configuración del límite diario por academia. Una prueba de Playwright que recorre todo: invitación, registro, llamada, evaluación, traducción, XP y ranking.
- **Pruebas:** la suma de costos; que un cambio en el límite se aplique de inmediato; la prueba de punta a punta completa en la URL de preview.
- **Demo:** recorrido completo en producción y vista del costo real de las llamadas de prueba.

## 11. Supuestos y decisiones pendientes

### Supuestos

- Las contraseñas solo las restablece el profesor o el admin, porque no hay email.
- Límites por defecto: 10 llamadas diarias por alumno y 20 mensajes del agente por llamada.
- Los 10 escenarios iniciales los escribe el equipo de desarrollo. Los profesores podrán crear los suyos en la fase 2.
- La versión 1 incluye solo las tareas 1 a 12. Todo lo demás queda para las fases 2 y 3.

### Decisiones pendientes

| # | Pregunta | Opciones |
|---|---|---|
| 1 | Idioma de la interfaz (menús y botones) | a. Inglés (más inmersión) · b. Español (más fácil para niveles bajos) · c. El usuario elige (traducción de la interfaz desde el inicio, algo más de trabajo por pantalla) |
| 2 | Zona horaria de cierre de los rankings semanales y mensuales | a. Una sola para todos (por ejemplo America/Bogota) · b. Una por academia (si hay academias en varios países) |
| 3 | Material para ajustar la rúbrica y los escenarios | a. Sí: rúbricas QA de call centers, guiones o programas de academias · b. No: se usa la rúbrica estándar de la sección 8 |

## Anexo A: Costo estimado por llamada

Supuesto: una llamada de unos 12 intercambios por chat (5 a 8 minutos) más la evaluación final, que suman unos 25,000 tokens de entrada y 3,000 de salida. Los tokens de entrada son altos porque en cada turno se reenvía la conversación completa.

| Modelo | Precio por millón de tokens (entrada / salida) | Costo por llamada | 3,000 llamadas/mes* |
|---|---|---|---|
| Gemini 2.5 Flash-Lite | $0.10 / $0.40 | ~$0.004 | ~$11 |
| Claude Haiku 5.5 | $0.10 / $0.50 | ~$0.005 | ~$16 |
| Gemini 3.1 Flash-Lite | $0.25 / $1.50 | ~$0.011 | ~$32 |
| Gemini 2.5 Flash | $0.30 / $2.50 | ~$0.015 | ~$45 |
| Claude Sonnet 5.5 | $2 / $10 | ~$0.10 | ~$310 |
| **Mixto (elegido):** Haiku 5.5 para el cliente + Sonnet 5.5 para la corrección | | ~$0.03 | ~$90 |

\* 3,000 llamadas al mes equivalen a unos 50 usuarios haciendo 2 llamadas diarias.

Notas:

- Precios tomados en noviembre de 2026 de la [página de precios de Anthropic](https://platform.claude.com/docs/en/about-claude/pricing) y de la [página de precios de Google Vertex AI](https://cloud.google.com/vertex-ai/generative-ai/pricing). Los precios de OpenAI no se incluyeron porque su página no cargó.
- A los modelos Claude 5.5 se les sumó un 30%, porque su tokenizador cuenta unos 30% más tokens para el mismo texto.
- Guardar en caché el prompt fijo de cada personaje baja el costo de entrada.
- La traducción al español con Haiku agrega menos de 1 centavo por evaluación y solo se paga una vez.
- La voz (fase 3) costará varias veces más que el texto. Ese costo se calculará al empezar esa fase.
  - Actualización (v1.2.0): la voz de la llamada usa el reconocimiento y las voces del navegador, así que no suma costo de IA. Una voz de un proveedor de pago se evaluaría aparte.
