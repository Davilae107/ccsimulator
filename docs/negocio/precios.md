# Precios de CallReady

> 19 de noviembre de 2026 · Los datos base (tasa, costo por llamada, ITBIS) están en el [índice](README.md#datos-base). Todos los precios son hipótesis hasta la revisión de la semana 6 del [plan de marketing](plan-de-marketing.md#reglas-de-decisión).

## Resumen

| Cliente | Plan | Precio | Llamadas por día |
|---|---|---|---|
| Individual | Mensual | **RD$1,800 al mes, ITBIS incluido** (US$29.77) | 10 |
| Individual | Trimestral | **RD$4,800 por 3 meses, ITBIS incluido** (RD$1,600 al mes) | 10 |
| Individual | Prueba | 7 días gratis, sin tarjeta | 10 |
| Academia | Grupo de 10 a 24 alumnos | **RD$650 por alumno al mes, más ITBIS** | 5 |
| Academia | Grupo de 25 a 49 alumnos | **RD$575 por alumno al mes, más ITBIS** | 5 |
| Academia | Grupo de 50 alumnos o más | **RD$500 por alumno al mes, más ITBIS** | 5 |
| Academia | Piloto | Gratis: 1 grupo de hasta 15 alumnos durante 4 semanas | 3 |

El precio individual incluye el ITBIS porque lo paga una persona y el anuncio debe mostrar el precio final. El de academias va sin ITBIS porque es una venta a una empresa, que suele comparar precios antes de impuestos.

## Fórmulas

- **Neto** = precio con ITBIS ÷ 1.18.
- **Costo de IA al mes** = llamadas por día × 30 × RD$1.8138.
- **Contribución** = neto − costo de IA. Es lo que cada cliente aporta para pagar los gastos fijos.
- **Margen** = contribución ÷ neto. No incluye anuncios, infraestructura ni comisiones de cobro: esos gastos van en el [punto de equilibrio](#punto-de-equilibrio).

Las cuentas usan los valores exactos y solo se redondea lo que se muestra. Por eso, sumar o restar los valores redondeados de una tabla puede dar RD$1 de diferencia.

## Individual

### Planes

| Plan | Precio con ITBIS | ITBIS | Neto | En US$ |
|---|---|---|---|---|
| Mensual | RD$1,800 | RD$275 | RD$1,525 | US$29.77 |
| Trimestral | RD$4,800 | RD$732 | RD$4,068 (RD$1,356 al mes) | US$79.39 |

- Todos los individuales están en la academia General, con 10 llamadas al día. Los anuncios pueden decir "hasta 300 llamadas al mes".
- Diez llamadas al día son más de una hora diaria (de 5 a 8 minutos cada una), así que casi nadie llega al máximo.
- El trimestral es un 11% más barato que tres meses sueltos (RD$5,400). Es el único descuento. No hay precio de lanzamiento para no enseñar que el precio real es más bajo.
- Se cobra por adelantado. El acceso dura 30 días (mensual) o 90 días (trimestral) desde el día del pago.
- Si el precio sube más adelante, los clientes activos mantienen su precio durante 6 meses.

### Márgenes del plan mensual

| Uso | Llamadas al mes | Costo de IA | Contribución | Margen |
|---|---|---|---|---|
| 2 al día | 60 | RD$109 | RD$1,417 | 93% |
| **3 al día (uso típico supuesto)** | 90 | RD$163 | **RD$1,362** | **89%** |
| 5 al día | 150 | RD$272 | RD$1,253 | 82% |
| 10 al día (máximo) | 300 | RD$544 (US$9.00) | RD$981 | 64% |

### Márgenes del plan trimestral, por mes

| Uso | Costo de IA | Contribución | Margen |
|---|---|---|---|
| 2 al día | RD$109 | RD$1,247 | 92% |
| 3 al día | RD$163 | RD$1,193 | 88% |
| 5 al día | RD$272 | RD$1,084 | 80% |
| 10 al día (máximo) | RD$544 | RD$812 | 60% |

### Prueba gratis

- Dura 7 días, no pide tarjeta y se activa con un código personal de 1 uso que vence en 3 días.
- Hay una prueba por número de WhatsApp. Se controla en la hoja de clientes.
- Costo máximo: 70 llamadas, RD$127 (US$2.10). Con un uso esperado de 8 llamadas: RD$15 (US$0.24).
- El costo de las pruebas sale de la reserva de IA del presupuesto de marketing (ver [plan-de-marketing.md](plan-de-marketing.md#presupuesto)).

## Academias

### Precios por alumno

| Tamaño del grupo | Por alumno al mes, sin ITBIS | Con ITBIS | En US$, sin ITBIS | Frente al neto individual (RD$1,525) |
|---|---|---|---|---|
| 10 a 24 alumnos | RD$650 | RD$767 | US$10.75 | 43% |
| 25 a 49 alumnos | RD$575 | RD$678.50 | US$9.51 | 38% |
| 50 alumnos o más | RD$500 | RD$590 | US$8.27 | 33% |

La comparación con el individual se hace con el neto (sin ITBIS) de los dos lados.

### Reglas para academias

- **Venta por grupo:** se pagan cupos × meses de duración del grupo, por adelantado. El mínimo es 10 cupos y 1 mes.
- **Tramo:** depende de los cupos que se pagan juntos en una misma compra.
- **Cupo:** es un alumno registrado en la academia durante el período pagado. En las primeras 2 semanas, la academia puede reemplazar sin costo a un alumno que se retiró.
- **Límite:** 5 llamadas al día por alumno.
- **Conteo mensual:** cada mes se cuentan los alumnos activos de la academia. Si hay más que cupos pagados, la diferencia se cobra al mismo precio por los meses que falten. Hace falta porque el profesor puede crear códigos y reactivar alumnos por su cuenta. Esta regla va escrita en la propuesta.
- **Varios grupos:** una academia con grupos en fechas distintas sigue siendo una sola academia en la app. Los cupos se suman.
- **Fin del grupo:** si la academia no renueva, se desactiva la academia completa. Sus datos se conservan y vuelven si renueva.
- **Factura:** con el comprobante fiscal que pida la academia (ver [Fiscal](#fiscal)).

### Márgenes por alumno al mes

Costo de IA por alumno: RD$54 con 1 llamada al día, RD$163 con 3 y RD$272 con 5.

| Precio | 1 al día (uso típico supuesto) | 3 al día | 5 al día (máximo) |
|---|---|---|---|
| RD$650 | 92% (RD$596) | 75% (RD$487) | 58% (RD$378) |
| RD$575 | 91% (RD$521) | 72% (RD$412) | 53% (RD$303) |
| RD$500 | 89% (RD$446) | 67% (RD$337) | 46% (RD$228) |

Entre paréntesis está la contribución por alumno.

### Ejemplo

Un grupo de 20 alumnos durante 3 meses:

| Concepto | Monto |
|---|---|
| 20 alumnos × 3 meses × RD$650 | RD$39,000 |
| ITBIS (18%) | RD$7,020 |
| **Total** | **RD$46,020** |
| Por alumno al mes, con ITBIS | RD$767 |

Si la academia cobra a cada alumno RD$1,000 más al mes como "laboratorio de llamadas", le quedan RD$233 por alumno al mes después de pagar los RD$767, sin contar sus propios impuestos.

### Piloto

- Gratis: 1 grupo de hasta 15 alumnos durante 4 semanas, con 3 llamadas al día.
- A cambio, el profesor asigna al menos 3 llamadas por semana a cada alumno, hay una reunión de resultados en la semana 4 y, si la academia queda satisfecha, da un testimonio con permiso escrito.
- Costo máximo: 15 alumnos × 28 días × 3 llamadas = 1,260 llamadas, US$37.80 (RD$2,285). Con 3 llamadas por semana por alumno: 180 llamadas, US$5.40 (RD$326).
- Como máximo hay 2 pilotos a la vez.
- Si la academia compra, el piloto no se cobra y su límite sube a 5 llamadas al día.

## Por qué US$30 y no RD$695

La primera propuesta era RD$695 al mes. Esta es la comparación con el mismo uso, 2 llamadas al día:

| | RD$695 al mes | RD$1,800 al mes |
|---|---|---|
| Neto | RD$589 | RD$1,525 |
| Costo de IA | RD$109 | RD$109 |
| Contribución | RD$480 | RD$1,417 |
| Clientes para el punto de equilibrio | 43 | 15 |

- Cada cliente a RD$1,800 aporta 2.95 veces más.
- RD$1,800 deja más dinero mientras pague al menos un 34% de las personas que pagarían a RD$695. Por ejemplo, si a RD$695 pagara el 15% de las pruebas, a RD$1,800 basta con que pague el 5.1%.
- El riesgo es que no hay datos verificados de ingresos en Santo Domingo. Se valida con las entrevistas de diciembre y con la conversión real (ver [plan-de-marketing.md](plan-de-marketing.md#validación-diciembre-de-2026)).

## Punto de equilibrio

### Gastos fijos al mes

| Partida | US$ | RD$ |
|---|---|---|
| Marketing (incluye la reserva de IA para pruebas y pilotos) | 300 | 18,138 |
| Vercel Pro | 20 | 1,209 |
| Neon Launch (estimado; al inicio puede bastar el plan Free) | 15 | 907 |
| Dominio | 2 | 121 |
| **Total** | **337** | **20,375** |

No incluye tu tiempo de trabajo ni comisiones de cobro.

### Clientes necesarios

Con el uso típico supuesto (individual 3 llamadas al día; alumno de academia 1 al día, a RD$650):

| Mezcla | Contribución al mes |
|---|---|
| 15 individuales | 15 × RD$1,362.18 = RD$20,433 |
| 8 individuales y 16 alumnos de academia | 8 × RD$1,362.18 + 16 × RD$595.59 = RD$10,897 + RD$9,529 = RD$20,427 |
| 35 alumnos de academia | 35 × RD$595.59 = RD$20,846 |

Las tres mezclas cubren los RD$20,375 de gastos fijos.

## Sensibilidad

### Si la IA cuesta más

El costo de US$0.03 por llamada es un estimado. Si la llamada real cuesta el doble (US$0.06):

| Caso | Margen con US$0.03 | Margen con US$0.06 |
|---|---|---|
| Individual, 3 al día | 89% | 79% |
| Individual, 10 al día | 64% | 29% |
| Academia a RD$650, 5 al día | 58% | 16% |
| Academia a RD$500, 5 al día | 46% | −9% (pierde dinero) |

Regla: si el costo real por llamada pasa de US$0.05 en el panel de costos:

1. Bajar el límite de General a 7 llamadas al día y el de las academias a 4.
2. Pedir un plan de código aparte para activar el caché de prompts, que el [README](../../README.md#diferencias-con-el-documento-de-requisitos) menciona como pendiente.
3. Volver a calcular este documento con el costo real.

### Comisión de cobro

Si se cobra con tarjeta y la comisión es del 4% (por confirmar con el procesador), se restan RD$72 por cada cobro mensual:

- El margen típico del individual baja del 89% al 85%.
- El punto de equilibrio sube a 16 individuales.

La transferencia bancaria no tiene esa comisión. Conviene ofrecerla primero.

### Tasa de cambio

La IA se paga en dólares y los clientes pagan en pesos. Si la tasa se mueve más de un 5% (por debajo de RD$57.44 o por encima de RD$63.48 por dólar), hay que revisar los precios.

## Fiscal

Confirmar todo con un contador antes de cobrar:

- **ITBIS:** el plan supone el 18%, incluido en el precio individual y sumado al de academias. Algunos servicios educativos están exentos de ITBIS: pregunta si CallReady califica. Si está exento, el neto individual sería RD$1,800 y todos los márgenes suben.
- **RNC y comprobantes:** qué tipo de comprobante fiscal (NCF) se emite a personas y cuál a empresas, y cómo se declaran cada mes.
- **Cobro con tarjeta:** comisiones y retenciones del procesador de pagos.

## Operación en el panel

### Individuales

| Paso | Qué haces | Dónde |
|---|---|---|
| 1. Llega un chat | Respondes con `/hola` y anotas a la persona en la hoja | WhatsApp Business y hoja de clientes |
| 2. Pide la prueba | Creas un código: **Role** student, **Max uses** 1, **Valid for (days)** 3. Envías `https://[DOMINIO]/register?code=[CÓDIGO]` con `/codigo` | `/admin` → General → **Users & codes** |
| 3. Día 2 | Envías `/dia2` para saber si ya hizo su primera llamada | WhatsApp |
| 4. Día 6 | Envías `/dia6` con los precios y la forma de pago | WhatsApp |
| 5. Paga | Anotas fecha, monto, comprobante y fecha de renovación (día 30 o 90). Envías `/activo` | Hoja de clientes |
| 6. No paga al día 8 | Pulsas **Deactivate** en su fila, envías `/pausa` y anotas el motivo | `/admin` → General → **Users & codes** |
| 7. Tres días antes de renovar | Envías `/renovacion` | WhatsApp |
| 8. Tres días después de la fecha sin pagar | Pulsas **Deactivate** y envías `/pausa` | Igual que el paso 6 |
| 9. Vuelve a pagar | Pulsas **Activate** en el mismo usuario. Conserva su XP, rango e historial. Envías `/activo` | Igual que el paso 6 |

Los textos de las respuestas rápidas están en [contenido-y-anuncios.md](contenido-y-anuncios.md#respuestas-rápidas). Cada cliente toma unos 5 minutos al mes. Con 50 clientes son unas 4 horas al mes: a partir de ese punto conviene el plan de código de cobros y vencimiento automáticos.

### Academias

| Paso | Qué haces | Dónde |
|---|---|---|
| 1. Acepta el piloto | Creas la academia: **Name**, **Slug**, **Time zone** `America/Santo_Domingo`, **Daily call limit** 3 | `/admin` → crear academia |
| 2. Acceso del profesor | Creas un código **Role** teacher, **Max uses** igual al número de profesores, **Valid for** 7 días, y se lo envías al coordinador | `/admin` → academia → **Users & codes** |
| 3. Acceso de los alumnos | El profesor crea el código de sus alumnos, o lo creas tú: **Role** student, **Max uses** 15, **Valid for** 7 días | Mismo lugar |
| 4. Semana 4 | Reunión de resultados con el panel del profesor (ver [kit-academias.md](kit-academias.md#piloto)) | `/teacher` |
| 5. Compra | Cobras por adelantado, subes **Daily call limit** a 5 y, si hay más cupos, creas un código con **Max uses** igual a los cupos nuevos | `/admin` |
| 6. Cada mes | Cuentas los alumnos activos: la columna **Users** menos los profesores, o la lista de **Users & codes**. Si pasan de los cupos, cobras la diferencia | `/admin` |
| 7. Fin del grupo sin renovar | Desactivas la academia | `/admin` |
| 8. Fin del piloto sin compra | Desactivas la academia y anotas la objeción | `/admin` |

Si la academia renueva con un grupo nuevo, se mantiene la academia, se desactiva a los alumnos que terminaron y se crea un código para los nuevos.

### Hoja de clientes

Una hoja de cálculo con una fila por cliente:

| Columna | Ejemplo |
|---|---|
| Nombre | María Pérez |
| WhatsApp | 809-555-0101 |
| Tipo | Individual / Academia |
| Usuario en la app | maria.perez |
| Origen | Anuncio A, Anuncio B, Anuncio C, orgánico, grupo de empleo, referido por [usuario], academia |
| Fecha del código | 2027-01-05 |
| Fecha de registro | 2027-01-05 |
| Plan | Prueba / Mensual / Trimestral / Piloto / Grupo |
| Cupos y meses (academias) | 20 × 3 |
| Fecha de pago | 2027-01-11 |
| Monto | RD$1,800 |
| Forma de pago | Transferencia / Tarjeta |
| Comprobante (NCF) | |
| Próxima renovación | 2027-02-10 |
| Estado | Prueba / Activo / Vence pronto / Desactivado |
| Motivo de baja | Precio, poco uso, consiguió empleo, otro |
| Meses gratis por referidos | 0 |

## Cuándo revisar los precios

- En las semanas 6 y 12, con las [reglas de decisión](plan-de-marketing.md#reglas-de-decisión) del plan de marketing.
- Si el costo real por llamada sale del rango de US$0.02 a US$0.05.
- Si la tasa de cambio se mueve más de un 5%.
- Antes de vender fuera de República Dominicana, con precios en dólares o en moneda local.
