# Negocio de CallReady

> 19 de noviembre de 2026 · Mercado inicial: Santo Domingo, República Dominicana

Esta carpeta tiene el plan para vender la app. En el código todavía se llama CC Simulator; se va a vender como **CallReady**. Estos documentos no cambian el código. Lo que necesita cambios en la app está marcado como "plan de código aparte".

## Documentos

| Documento | Qué tiene |
|---|---|
| [precios.md](precios.md) | Precios para individuales y academias, márgenes, punto de equilibrio y cómo dar y quitar acceso desde el panel |
| [nombre-y-marca.md](nombre-y-marca.md) | Por qué CallReady, comprobaciones pendientes, lemas, tono y dónde cambiar el nombre en la app |
| [plan-de-marketing.md](plan-de-marketing.md) | Público, validación, posicionamiento, canales, presupuesto, metas, calendario de 12 semanas y reglas de decisión |
| [kit-academias.md](kit-academias.md) | Lista de academias, mensajes, guion de la demo, piloto, objeciones y propuesta de ejemplo |
| [contenido-y-anuncios.md](contenido-y-anuncios.md) | Material existente, ideas de video, calendario de contenido, anuncios, WhatsApp Business y referidos |

Orden de lectura sugerido: este índice, precios, plan de marketing y luego los demás según la tarea.

## Datos base

Todos los números de la carpeta salen de esta tabla. Si cambia un dato, hay que recalcular [precios.md](precios.md) y revisar los demás documentos.

| Dato | Valor | Fuente |
|---|---|---|
| Tasa de cambio | US$1 = RD$60.46 | [ExchangeRate-API](https://open.er-api.com/v6/latest/USD), 19 nov 2026 (valor exacto 60.456988) |
| Costo de IA por llamada | US$0.03 = RD$1.81 (en las cuentas, RD$1.8138) | Estimado del Anexo A de [requisitos.md](../requisitos.md#anexo-a-costo-estimado-por-llamada). Precios por token en `src/lib/ai/pricing.ts` |
| ITBIS | 18%. Neto = precio con ITBIS ÷ 1.18 | Tasa general. Confirmar con un contador si aplica (ver [precios.md](precios.md#fiscal)) |
| Límite diario por defecto | 10 llamadas por alumno | `prisma/schema.prisma` (`dailyCallLimit @default(10)`) |
| Rango del límite diario | 1 a 100 | `src/lib/validation.ts` |
| Usos por código | 1 a 500 | `src/lib/validation.ts` |
| Vigencia de un código | 1 a 365 días | `src/lib/validation.ts` |
| Mensajes por llamada | Máximo 20 del agente | [requisitos.md](../requisitos.md), RF-12 |
| Llamada que da XP | 4 mensajes del agente o más | [requisitos.md](../requisitos.md), sección 8 |
| Duración de una llamada | 5 a 8 minutos | Anexo A de requisitos.md |
| Vercel Pro | US$20 al mes | [vercel.com/pricing](https://vercel.com/pricing), 19 nov 2026 |
| Neon | Free: US$0. Launch: unos US$15 al mes para una base pequeña | [neon.com/pricing](https://neon.com/pricing), actualizada el 4 nov 2026 |
| Dominio | Unos US$2 al mes (US$20 al año) | Estimado. Confirmar con el registrador |
| Mes | 30 días | Convención de las cuentas |

Regla de redondeo: las cuentas usan los valores exactos y solo se redondea el resultado que se muestra. Los pesos van sin centavos, salvo en precios por alumno, y los porcentajes van sin decimales.

## Lo que la app permite hoy

El plan comercial funciona con estas funciones, sin tocar el código.

| Necesidad | Cómo se hace | Dónde está |
|---|---|---|
| Dar acceso a una persona | Un código de invitación con 1 uso que vence en pocos días. El enlace `/register?code=CÓDIGO` abre el registro con el código ya escrito | `/admin` → **Users & codes**. Código: `createInviteCodeFor` en `src/lib/services/management.ts` y `src/app/(auth)/register/page.tsx` |
| Limitar los cupos de una academia | Un código con **Max uses** igual a los cupos | Mismo formulario |
| Dar un límite diario distinto a cada cliente | Una academia por cliente, con su **Daily call limit** | `/admin`, `updateAcademy` |
| Quitar y devolver el acceso a una persona | **Deactivate** y **Activate** en la lista de usuarios. Se conserva el progreso y se cierran sus sesiones | `setUserActive` |
| Cortar a una academia completa | Desactivar la academia. Nadie de ella puede entrar, ni el profesor | `setAcademyActive`, `src/lib/session.ts`, `src/lib/auth.ts` |
| Ver el gasto real de IA | Tabla **AI cost by academy and month** (meses en UTC) | `/admin`, `getCostReport` |
| Contar usuarios de una academia | Columna **Users** de `/admin`. Cuenta a todos, profesores incluidos | `listAcademies` |

## Lo que la app no permite

Cada punto necesita un plan de código aparte.

- Cobrar en línea o renovar sola. Los cobros son manuales.
- Que el acceso venza solo. Un usuario sigue activo hasta que alguien lo desactiva.
- Mover a un alumno a otra academia. Por eso la prueba gratis y el plan pagado de los individuales van en la misma academia, General.
- Tener planes distintos dentro de una misma academia.
- Impedir que un profesor cree más códigos de alumno o reactive a los alumnos que desactivaste. Los cupos de las academias se controlan con el contrato y un conteo mensual (ver [precios.md](precios.md#reglas-para-academias)).
- Desactivar la academia General. Su botón está bloqueado, así que los individuales se desactivan uno por uno.

## Hipótesis por validar

No encontré fuentes públicas fiables sobre el mercado dominicano. Estos supuestos sostienen el plan y se validan antes de subir el presupuesto.

| Hipótesis | Cómo se valida | Cuándo |
|---|---|---|
| En Santo Domingo hay demanda de práctica de inglés para call center | 10 ofertas de empleo y 10 entrevistas | Diciembre de 2026 |
| RD$1,800 al mes es un precio aceptable | Preguntas de precio en las entrevistas y conversión real de las pruebas | Diciembre y semana 6 |
| Una práctica por chat de texto se percibe como práctica de llamadas | Entrevistas y objeciones en WhatsApp | Diciembre a semana 6 |
| Un chat de WhatsApp desde un anuncio cuesta unos US$1 | Anuncio de prueba de 7 días a US$5 por día | 14 al 20 de diciembre |
| La mitad de los chats pide la prueba y el 6% de las pruebas paga | Embudo real | Semanas 1 a 6 |
| Las academias pagan de RD$500 a RD$650 por alumno al mes | Precios de 5 academias y reacciones en las demos | Diciembre a semana 6 |
| Muchas academias abren grupos en enero | Preguntarlo en el primer contacto | Diciembre |
| El costo real por llamada es de US$0.04 o menos | 10 llamadas de prueba con la IA real y el panel de costos | Antes de lanzar |
| Uso típico: 3 llamadas al día por individual y 1 al día por alumno de academia | Llamadas del panel ÷ usuarios activos | Semana 4 |

## Pasos antes de lanzar

- [ ] **Nombre en la app (plan de código aparte):** cambiar "CC Simulator" por CallReady en los archivos listados en [nombre-y-marca.md](nombre-y-marca.md#cambio-en-la-app) y volver a correr `npm run media`. Hasta entonces, todas las capturas y videos muestran "CC Simulator".
- [ ] **Despliegue:** seguir la sección "Despliegue en Vercel con Neon" del [README](../../README.md). Usar Vercel Pro, porque el plan Hobby es solo para uso personal y no comercial.
- [ ] **Claves:** contraseña fuerte para el super admin (`SUPERADMIN_PASSWORD`) y un `BETTER_AUTH_SECRET` aleatorio.
- [ ] **Código de prueba:** después de correr el seed en producción, desactivar el código `WELCOME-2026` (o el de `SEED_TEST_INVITE_CODE`). Tiene 100 usos, no vence y da acceso gratis a General.
- [ ] **Zona horaria de General:** cambiarla a `America/Santo_Domingo` en `/admin`. El seed la crea con `America/Bogota`, que va una hora atrás, así que los límites diarios, las rachas y los rankings cerrarían a la 1:00 a. m. de Santo Domingo.
- [ ] **Zona horaria de cada academia nueva:** escribir `America/Santo_Domingo` al crearla, porque el formulario trae `America/Bogota`.
- [ ] **Límite de General:** dejarlo en 10 llamadas al día (es el valor por defecto).
- [ ] **Datos de demostración:** no correr `npm run db:seed:demo` contra producción. Crea "Academia Demo" y sus usuarios saldrían en el ranking global. Las demos se hacen en local (ver [kit-academias.md](kit-academias.md#demo-de-20-minutos)).
- [ ] **Costo real:** hacer 10 llamadas de prueba con la IA real y anotar el costo por llamada del panel. Si pasa de US$0.05, aplicar la regla de [precios.md](precios.md#si-la-ia-cuesta-más) antes de lanzar.
- [ ] **Fiscal y legal:** RNC, comprobantes fiscales (NCF), ITBIS, cuenta bancaria del negocio, términos del servicio y aviso de privacidad según la Ley 172-13 de protección de datos personales. Revisarlo con un contador y, si es posible, con un abogado.
- [ ] **Marca:** dominio, usuarios de redes y búsqueda en ONAPI (ver [nombre-y-marca.md](nombre-y-marca.md#comprobaciones)).
- [ ] **WhatsApp Business:** perfil, catálogo, etiquetas y respuestas rápidas (ver [contenido-y-anuncios.md](contenido-y-anuncios.md#whatsapp-business)).
- [ ] **Hoja de clientes:** crearla con las columnas de [precios.md](precios.md#hoja-de-clientes).
- [ ] **Anuncios:** cuenta publicitaria de Meta con método de pago.
