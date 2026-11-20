# Nombre y marca: CallReady

> Decidido el 19 de noviembre de 2026. Faltan las [comprobaciones](#comprobaciones) de dominio, redes y registro de marca.

## Decisión

La app se vende como **CallReady**, que en inglés significa "listo para la llamada".

- **Lema principal:** "Llega listo a tu primera llamada."
- **Descriptor:** "CallReady · Simulador de llamadas de call center en inglés". Va al lado del nombre cuando quien lo lee no conoce la app, por ejemplo en la biografía de Instagram o en la hoja para academias.

## Por qué no CC Simulator

- **"CC" es ambiguo.** Al buscar "CC Simulator" en Bing (19 nov 2026) salen Creative Commons, CCleaner, Comedy Central y el "CC" del correo. Quien vea un anuncio y lo busque no encuentra la app.
- **No dice el resultado.** No menciona inglés, trabajo ni empleo bilingüe.
- **"Simulator" suena a videojuego.** A US$30 al mes conviene sonar a formación profesional.
- **Es difícil de registrar.** Los nombres descriptivos suelen ser difíciles de registrar como marca.

## Por qué CallReady

- Dice lo que se compra: estar listo para atender clientes en inglés.
- Usa palabras que el sector ya dice en inglés ("call", "ready").
- Es corto y en español se pronuncia "col-rédi".
- Sirve igual en toda Latinoamérica.
- Da frases para la comunicación: "¿Ya estás CallReady?", "Ponte CallReady antes de la entrevista".
- Encaja con lo que la app ya tiene: el ícono de headset y la insignia "First Call".

## Riesgos

- **Dominio ocupado.** `callready.com` tiene un sitio activo (19 nov 2026). Hay que usar otro dominio.
- **Otras marcas.** Puede haber empresas o apps llamadas CallReady. La búsqueda en Bing no dio resultados útiles, así que no está verificado.
- **Escritura.** Algunas personas lo escribirán "Col Ready" o "Call Redy". Los anuncios y videos deben mostrarlo escrito, y los usuarios de redes deben ser fáciles de encontrar.

## Comprobaciones

Hacerlas antes de gastar en anuncios o imprimir algo.

| # | Qué | Opciones | Estado |
|---|---|---|---|
| 1 | Dominio | `callready.app`, `callready.do` (en NIC.DO), `getcallready.com`, `callready.lat` | Pendiente |
| 2 | Instagram | @callready, @callready.do, @callreadyrd | Pendiente |
| 3 | TikTok | Los mismos que en Instagram | Pendiente |
| 4 | Página de Facebook y nombre en WhatsApp Business | CallReady | Pendiente |
| 5 | ONAPI: búsqueda de marcas parecidas | Clases de Niza 9 (software), 41 (educación y formación) y 42 (software como servicio) | Pendiente |
| 6 | Google, App Store y Google Play | "CallReady" junto a call center, English, training | Pendiente |
| 7 | Solicitud de registro en ONAPI | Solo si el punto 5 sale limpio | Pendiente |

Si los puntos 5 o 6 muestran otra marca CallReady en educación o software, se usa un nombre de respaldo.

## Respaldos

| Nombre | Lema | A favor | En contra |
|---|---|---|---|
| Modo Bilingüe | "Activa tu modo bilingüe." | Gancho fuerte en español y sirve en Latinoamérica | Es descriptivo, así que es más difícil de registrar. La "ü" obliga a usar `modobilingue` en el dominio |
| Dialo | "Practica la llamada antes de que suene." | Es inventado, el más fácil de registrar | No dice qué es; necesita el descriptor al lado |

Otros nombres que se consideraron: HeadsetOn, Soy Bilingüe, AgentUp, CallQuest, FirstCall, LiveLine y Callio. Se descartaron porque suenan a juego (CallQuest), son genéricos (LiveLine, FirstCall, Callio) o se leen mal en español (AgentUp).

## Identidad básica

- **Escritura:** CallReady, junto y con la C y la R en mayúscula. No "Call Ready" ni "Callready".
- **Lemas por público:**
  - Quien busca su primer empleo: "Llega listo a tu primera llamada."
  - Agentes que ya trabajan: "Practica la llamada difícil antes de que te toque."
  - Academias: "El laboratorio de llamadas de tu academia."
- **Tono:** de tú, frases cortas, directo y motivador. Habla de práctica, correcciones y progreso.
- **Lo que nunca se promete:** un empleo, un salario o un nivel de inglés en cierto número de días.
- **Honestidad sobre el formato:** la llamada es por chat de texto. Los textos dicen "simulación de llamada por chat" o "atiendes al cliente por chat" cuando haga falta. La voz es de la fase 3 de [requisitos.md](../requisitos.md).
- **Ícono:** el headset que ya usa la app (`Headset` de lucide-react).
- **Hashtags:** #CallReady #InglésParaCallCenter #CallCenterRD #InglésRD.

## Cambio en la app

Es un plan de código aparte. El texto "CC Simulator" aparece en:

| Archivo | Dónde se ve |
|---|---|
| `src/app/layout.tsx` | Título de las páginas en el navegador |
| `src/lib/auth.ts` | `appName` de Better Auth |
| `src/components/site-header.tsx` | Encabezado y pie de la página de inicio |
| `src/app/page.tsx` | Título de la portada |
| `src/app/how-it-works/page.tsx` | Título y descripción de `/how-it-works` |
| `src/components/how-it-works/how-it-works-player.tsx` | Logo dentro de la animación |
| `src/app/(auth)/layout.tsx` | Login y registro |
| `src/app/(app)/layout.tsx` | Barra superior de la zona privada |

Además:

- **Moneda:** "CC Coins" aparece en `src/components/player-status.tsx` y en los documentos. Hay que decidir si pasa a otro nombre (por ejemplo "Ready Coins") o solo "coins".
- **Documentación:** README y `docs/`.
- **Imágenes y videos:** después del cambio, correr `npm run media` para que muestren CallReady.
