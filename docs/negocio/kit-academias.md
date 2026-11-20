# Kit de ventas para academias

> 19 de noviembre de 2026 · Precios y reglas en [precios.md](precios.md#academias) · Embudo y metas en el [plan de marketing](plan-de-marketing.md#academias-1)

## Lista de academias

**Meta:** 40 academias e institutos del Gran Santo Domingo en la lista antes del 6 de diciembre de 2026, con al menos 15 de prioridad A.

**Dónde buscarlas:**

- Google Maps: "academia de inglés", "instituto de inglés", "inglés para call center" en Santo Domingo.
- Instagram y Facebook: las mismas búsquedas y las academias que siguen o comentan en cuentas de empleo de call center.
- Institutos técnicos y centros de formación que tengan cursos de inglés o de servicio al cliente.

**Prioridad:**

| Prioridad | Tipo |
|---|---|
| A | Anuncian "inglés para call center" o tienen convenios con call centers |
| B | Inglés general con muchos alumnos adultos |
| C | El resto |

**Columnas de la lista:**

| Columna | Ejemplo |
|---|---|
| Academia | [Nombre] |
| Prioridad | A |
| Zona | Distrito Nacional |
| Decisor y cargo | [Nombre], directora |
| Contacto | WhatsApp, Instagram o correo |
| ¿Curso para call center? | Sí |
| Precio que cobra al mes | RD$[monto] |
| Alumnos aproximados | 120 |
| Cuándo abre grupos | Enero, mayo, septiembre |
| Estado | Por contactar / Contactada / Demo / Piloto / Propuesta / Cliente / No |
| Próximo paso y fecha | Demo el 10 dic, 3:00 p. m. |
| Notas y objeciones | |

## Mensajes

### Primer contacto (WhatsApp o Instagram)

> Hola, [nombre]. Soy [tu nombre], de CallReady, una app para practicar llamadas de call center en inglés con clientes de inteligencia artificial. Al terminar cada llamada, el alumno ve su puntaje y cada error corregido, y el profesor ve el progreso de cada alumno. ¿Le puedo mostrar en 20 minutos cómo funciona? Ofrecemos un piloto gratis de 4 semanas para un grupo.

### Seguimiento, 3 días después

> Hola, [nombre]. Le comparto un video de un minuto con una llamada completa: [enlace]. Si le interesa, ¿le queda bien el [día] a las [hora] para la demo, en su academia o por videollamada?

### Después de la demo, el mismo día

> Gracias por su tiempo, [nombre]. Como hablamos, el piloto es gratis: un grupo de hasta 15 alumnos durante 4 semanas, con una reunión de resultados al final. Si le parece, lo empezamos el lunes [fecha]. Solo necesito el nombre del profesor que lo va a coordinar.

### Antes de la reunión de resultados del piloto

> Hola, [nombre]. El piloto termina el [fecha]. ¿Nos vemos el [día] a las [hora] para revisar cuántas llamadas hizo cada alumno y en qué mejoraron? Son 20 minutos.

## Demo de 20 minutos

### Preparación

Se hace en tu computadora, nunca con la base de producción: los datos de demostración saldrían en el ranking global de los clientes reales.

1. En `.env`, pon `AI_PROVIDER="anthropic"` y `ANTHROPIC_API_KEY` para que el cliente de IA sea real (unos US$0.03 por llamada). Si no vas a tener internet, usa `AI_PROVIDER="mock"`: el cliente da respuestas simuladas.
2. Antes de cada demo:

   ```bash
   npm run db:up
   npm run db:migrate
   npm run db:seed
   npm run db:seed:demo   # repítelo antes de cada demo: deja a Julia otra vez a 20 XP de subir de rango
   npm run dev
   ```

3. Abre dos ventanas en `http://localhost:3000`:
   - Ventana normal: entra como `junior.demo` (Julia Pérez).
   - Ventana de incógnito: entra como `profe.demo`.
   - La contraseña de los dos es `Demo-pass-2026`.
4. Ten listos en el celular el video `gameplay.mp4` y la hoja de presentación, por si falla la conexión.
5. Hasta que se haga el cambio de nombre, la app dice "CC Simulator". Dilo al empezar: "es el nombre interno; la marca es CallReady".

### Guion

| Minuto | Pantalla | Qué muestras | Qué dices |
|---|---|---|---|
| 0 a 3 | Ninguna | Preguntas | "¿Cuántos minutos habla cada alumno en una clase? ¿Cuántos de sus alumnos quieren trabajar en un call center?" |
| 3 a 5 | `/dashboard` como Julia | XP, rango Trainee y racha | "Así ve el alumno su progreso. A Julia le faltan 20 XP para subir a Junior Agent." |
| 5 a 10 | `/play` → un escenario de nivel 1 → `/call/[id]` | Una llamada en vivo: saludar con tu nombre y el de la empresa, verificar la identidad y resolver. Escribe 4 mensajes o más y pulsa terminar | "El cliente es una IA y no corrige durante la llamada, igual que un cliente real. La llamada es por chat." |
| 10 a 13 | `/call/[id]/results` | Puntaje total, 5 categorías, lista del protocolo, correcciones, frases sugeridas, botón "Traducir al español", XP y subida a Junior Agent con el nivel 2 desbloqueado | "Esto es lo que un profesor no puede hacer con 20 alumnos a la vez: corregir cada frase de cada llamada." |
| 13 a 17 | `/teacher` como profe.demo → Ana Torres | La lista con las llamadas y la última llamada de cada alumno. En la página de Ana, su gramática sube de 52 a 63, 75 y 86 en 4 llamadas. Abre una llamada para ver la transcripción | "Usted ve quién practica, quién no y en qué falla cada uno." |
| 17 a 18 | `/teacher` | El formulario para crear un código de alumnos | "Para sumar a un grupo, crea un código y se lo da a los alumnos." |
| 18 a 19 | `/leaderboard` | Pestañas de semana, mes y total; academia y global | "Los alumnos compiten entre ellos y con otras academias." |
| 19 a 20 | Ninguna | La propuesta | El piloto gratis, los precios por grupo y una fecha concreta para empezar |

Si la llamada en vivo tiene menos de 4 mensajes, da 0 XP y Julia no sube de rango. En ese caso, muestra la subida de rango en el video.

## Piloto

Las condiciones y el costo están en [precios.md](precios.md#piloto). Los pasos en el panel están en [precios.md](precios.md#academias-1).

**La academia se compromete a:**

- Nombrar a un profesor coordinador.
- Asignar al menos 3 llamadas por semana a cada alumno.
- Reunirse 20 minutos al final del piloto.
- Dar un testimonio con permiso escrito si queda satisfecha.

**Tú te comprometes a:**

- Crear la academia y los códigos el mismo día.
- Dar soporte por WhatsApp en horario de trabajo.
- Enviar un resumen corto cada viernes: alumnos activos y llamadas de la semana.

**Agenda de la reunión de resultados:**

1. Alumnos que entraron y llamadas de cada uno (columna **Calls** de `/teacher`).
2. Promedio por categoría y un caso de mejora (la página de un alumno en `/teacher`).
3. Lo que dicen los alumnos, con una encuesta de 3 preguntas enviada en la semana 4:
   - Del 1 al 5, ¿cuánto te ayudó?
   - ¿Qué fue lo mejor?
   - ¿Lo seguirías usando?
4. La propuesta con precio y fecha de inicio.

## Objeciones

| Objeción | Respuesta |
|---|---|
| "Ya tenemos profesores." | CallReady no reemplaza al profesor. Le da a cada alumno práctica todos los días y al profesor un informe de en qué falla cada uno. |
| "Es caro." | Con 20 alumnos son RD$650 al mes por alumno, unos RD$22 al día por hasta 5 llamadas. La academia puede cobrarlo como laboratorio de llamadas (ver el [ejemplo](precios.md#ejemplo)). |
| "Mis alumnos no tienen computadora." | Funciona en el celular. |
| "¿Es con voz?" | Hoy es por chat de texto: practican qué decir y cómo decirlo. La voz está en el plan del producto. |
| "Mis alumnos tienen nivel bajo." | El nivel 1 es A2, con clientes que hablan simple. Las correcciones se pueden traducir al español. |
| "La app está en inglés." | Es a propósito, para que practiquen en inglés. Las correcciones se traducen con un botón. |
| "¿Y si la IA corrige mal?" | La evaluación sigue una rúbrica fija de 5 categorías. El profesor ve la transcripción completa de cada llamada. |
| "¿Qué pasa con los datos de mis alumnos?" | Solo piden usuario y contraseña, sin correo. El profesor solo ve a su academia. El profesor restablece las contraseñas. |
| "¿Podemos crear nuestros propios casos?" | Hoy hay 10 escenarios fijos de 5 industrias. Un editor de escenarios para profesores está en el plan del producto. |
| "¿Qué pasa cuando termine el grupo?" | Se desactiva el acceso y se guarda el progreso. Si renuevan, todo vuelve como estaba. |
| "Déjeme pensarlo." | "Claro. ¿Le parece si empezamos el piloto gratis el lunes [fecha] con un solo grupo, y lo decide con los resultados?" |

## Hoja de presentación

Texto para una página impresa o un PDF.

> **CallReady · El laboratorio de llamadas de tu academia**
>
> Sus alumnos quieren trabajar en call centers bilingües, pero en clase cada uno habla pocos minutos. Con CallReady practican llamadas en inglés todos los días, con clientes de inteligencia artificial.
>
> **Cómo funciona**
> 1. **Atiende la llamada.** Un cliente de IA llega con un problema real. El alumno lo saluda, verifica su identidad y lo resuelve en inglés, por chat.
> 2. **Recibe la corrección.** Al colgar ve su puntaje en gramática, vocabulario, empatía, protocolo y resolución, cada error corregido y frases más profesionales.
> 3. **Sube de nivel.** Gana XP, insignias y puestos en el ranking, y desbloquea clientes más difíciles.
>
> **Qué ve el profesor:** quién practica, cuántas llamadas hizo cada alumno, su promedio por categoría, su evolución y la transcripción de cada llamada.
>
> **Incluye:** 10 situaciones de 5 industrias (telecomunicaciones, banca, tiendas, soporte técnico y aerolíneas), 5 niveles de A2 a C1+, hasta 5 llamadas al día por alumno y soporte por WhatsApp.
>
> **Precio por alumno al mes:** RD$650 (10 a 24 alumnos) · RD$575 (25 a 49) · RD$500 (50 o más). Más ITBIS.
>
> **Piloto gratis:** un grupo de hasta 15 alumnos durante 4 semanas.
>
> [Tu nombre] · [WhatsApp] · [dominio]

## Propuesta de ejemplo

> **Propuesta de CallReady para [Academia]**
> Fecha: [fecha] · Válida por 15 días
>
> **Grupo:** 20 alumnos durante 3 meses, del [fecha de inicio] al [fecha de fin].
>
> **Incluye:**
> - Acceso para 20 alumnos y [n] profesores.
> - Hasta 5 llamadas al día por alumno.
> - Panel del profesor con el progreso de cada alumno.
> - Soporte por WhatsApp de lunes a viernes, de [hora] a [hora].
> - Una reunión de resultados al mes.
>
> | Concepto | Monto |
> |---|---|
> | 20 alumnos × 3 meses × RD$650 | RD$39,000 |
> | ITBIS (18%) | RD$7,020 |
> | **Total** | **RD$46,020** |
>
> **Condiciones:**
> - El pago es por adelantado, por transferencia, antes de la fecha de inicio.
> - Un cupo es un alumno registrado durante el período pagado. En las primeras 2 semanas, la academia puede reemplazar sin costo a un alumno que se retire.
> - Cada mes se cuentan los alumnos activos. Si hay más que cupos pagados, la diferencia se cobra a RD$650 por alumno al mes, más ITBIS, por los meses que falten.
> - Al terminar el período, el acceso se desactiva y el progreso se guarda. Si la academia renueva, vuelve igual.
> - Los datos de los alumnos solo se usan para dar el servicio, según el aviso de privacidad.
>
> Firma de [Academia]: ____________________ · Firma de CallReady: ____________________
