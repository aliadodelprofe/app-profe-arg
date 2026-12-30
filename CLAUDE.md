# Proyecto — App para profesores independientes

Contexto permanente del proyecto. Leé este archivo antes de proponer cambios.

---

## Qué es

SaaS para el **profesor independiente que alquila salas y da clases por su cuenta** — no trabaja para una academia. Baile (bachata, salsa), y a futuro yoga, zumba, artes marciales, música, idiomas.

**Posicionamiento:** no es software de reservas, es software de formaciones y grupos. Los competidores (Acuity, Vagaro, OfferingTree, Momence) asumen turnos sueltos en un calendario. Acá el objeto central es un **grupo de gente que cursa junta**.

**Mercado inicial:** Argentina. Después España, Italia, México, Colombia.

**Dos tipos de usuario:**
- **Profesor** — administra. Usa la app también desde computadora.
- **Alumno** — consume. Móvil. Entra por el contenido de sus clases, no por el pago.

---

## Reglas de seguridad — INNEGOCIABLES

Estas cuatro no se discuten ni se posponen. La app maneja datos personales de alumnos de terceros.

1. **Aislamiento entre tenants.** Un profesor NUNCA puede ver datos de otro. Se garantiza con Row Level Security en Postgres, no con lógica en el front-end.
2. **`tenant_id` en todas las tablas de datos**, incluso donde parezca redundante. Simplifica y acelera las políticas de RLS.
3. **La `service_role` key jamás va al front-end.** Solo la `anon` key. La `service_role` solo en el servidor, si alguna vez hace falta.
4. **Nada de credenciales en el código.** Todo por variables de entorno. `.env.local` en `.gitignore`, `.env.example` versionado sin valores reales.

**Después de cualquier cambio en el esquema o en las políticas: correr la prueba de los dos profesores.** Dos tenants de prueba, intentar activamente leer y escribir datos del otro desde la sesión de cada uno. Si algo pasa, se frena todo hasta arreglarlo.

**Y correr TODAS las pruebas repetibles, no solo la del tema que se tocó.** Una migración que elimina una columna rompe en silencio cualquier prueba que la nombre, y una prueba que no corre no protege nada. Pasó: la 0011 eliminó `enrollments.agreed_price` y `aislamiento_alumno.sql` —la prueba de aislamiento del portal del alumno— quedó sin poder ejecutarse durante un mes, sin que nadie se enterara. La lista de pruebas está en `docs/ESTADO.md`. **Se corren todas de una con `npm run prueba:base`**, que las pasa por Node en orden y al final dice si algo falló; el SQL Editor no sirve para la tanda porque muestra solo el resultado de la última consulta.

---

## Stack

- **Base de datos y auth:** Supabase (Postgres). Elegido sobre Firebase por RLS, datos relacionales, costo predecible y facilidad de salida.
- **Dos proyectos de Supabase:** `dev` y `prod`. Región São Paulo (la más cercana a Argentina).
- **Front:** web app / PWA instalable. NO app nativa. Si algún día hace falta estar en las tiendas, se envuelve con Capacitor — no se reescribe.
- **Video de los recaps:** a un servicio de video externo. NUNCA al storage de la base.

---

## Los tres formatos

Todo lo que hace un profesor entra en tres formatos. **Comparten alumno, asistencia, cargo, pago y recap.** Un solo modelo con un campo de formato — nunca tres productos separados.

| Formato | Qué es | Fin |
|---|---|---|
| `cycle` | Grupo cerrado, cupo, contenidos que progresan. La "formación". **Un workshop es un ciclo de una sola sesión.** | Sí |
| `regular` | Recurrente, abierta, gente que entra y sale. **Es lo que hace la mayoría del mercado.** | No |
| `private` | Uno a uno, agendada, por hora. Incluida en todos los planes. | No |

---

## Cómo se cobra — el punto clave del modelo

**La forma de pago NO es una propiedad del formato. Es de cada inscripción.** Dentro de un mismo grupo regular puede haber alumnos pagando por clase y otros pagando el mes con descuento.

- **Regular:** por clase. Si paga el mes por adelantado, precio mensual con descuento.

**Los precios son del GRUPO, no del alumno.** Cada grupo tiene su precio por clase y su
precio mensual con el descuento ya aplicado. Lo que elige cada alumno al inscribirse es
cuál de esos dos usa, y eso vive en `billing_mode` de su inscripción. Dos alumnos del
mismo grupo pueden pagar montos distintos, pero porque eligieron distinto, no porque se
les haya negociado distinto.

**La cuota mensual vence al EMPEZAR el mes, no al terminarlo.** Si venciera al final, el
alumno cursa las cuatro clases y recién ahí se ve que no pagó. Con vencimiento el día 1,
el que no pagó aparece antes de la primera clase.

**Un mes semanal tiene 4,33 clases, no 4.** Son 52 clases al año repartidas en 12 meses.
La cuota es **fija**: el profesor se come el mes de cinco y gana el de cuatro. Por eso no
hay un segundo precio para los meses de cinco — el precio ya se piensa sobre el promedio.
La constante y las cuentas viven en `src/comun/precios.ts`; nunca comparar contra 4.
- **Cycle (formación):** cuota mensual mientras dure.
- **Cycle (workshop):** pago único por asistir.
- **Private:** por clase, o descuento pagando 4 clases del mes por adelantado.

### Pagos en Argentina
Se cobra por **transferencia**, no con tarjeta. El producto NO procesa pagos: **concilia**.

Flujo: el alumno declara la transferencia (monto, fecha, comprobante) → le llega al profesor como pendiente → confirma con un toque → el estado de cuenta se actualiza solo.

Esto es diferencial competitivo: ningún producto internacional lo contempla.

---

## Modelo de datos

Nombres de tablas y columnas en **inglés, snake_case**. Textos de interfaz en **español**.

```
tenants            id, name, discipline, plan, created_at
tenant_members     tenant_id, user_id, role (owner|teacher|assistant)
students           id, tenant_id, full_name, contact, user_id (nullable), status
groups             id, tenant_id, name, format (cycle|regular|private),
                   level, capacity, start_date, end_date (null si regular),
                   venue, address, weekday, default_start_time,
                   price_per_session, price_per_period, price_one_time
sessions           id, tenant_id, group_id, date, start_time, duration_min, recap
enrollments        id, tenant_id, group_id, student_id,
                   billing_mode (per_session|per_period|one_time),
                   agreed_price (excepción: vacío = precio del grupo),
                   discount, start_date, end_date, status
attendance         id, tenant_id, session_id, student_id, status (present|absent|excused)
charges            id, tenant_id, enrollment_id, amount, period (nullable),
                   session_id (nullable), due_date, status
payments           id, tenant_id, student_id, amount, method (transfer|cash|other),
                   declared_at, receipt_url, status (declared|confirmed|rejected),
                   confirmed_by, confirmed_at
payment_allocations payment_id, charge_id, amount
announcements      id, tenant_id, title, body, published_at
benefits           id, tenant_id (nullable si es global), brand, description,
                   discount, valid_until
```

**Notas:**
- Un **pago puede cubrir varios cargos** — de ahí `payment_allocations`.
- `tenant_members` permite que Tomás y su pareja compartan un tenant, y deja la puerta abierta a varios profesores en una misma escuela sin rediseñar nada.
- Los **cargos se generan** por asistencia (`per_session`), por período (`per_period`) o al inscribirse (`one_time`). Todo cargo va enlazado a su inscripción (`enrollment_id`): es lo que dice de qué grupo viene esa deuda.

---

## Planes y límites

Confirmado el 28/12/2026. Reemplaza a los cuatro planes viejos (Esencial, Pro, Estudio y Multi).

| Plan | Alumnos activos | Precio final por mes | Fundadores |
|---|---|---|---|
| Esencial | hasta 15 | $14.000 | $8.000 |
| Pro | 16 a 35 | $23.000 | $14.000 |
| Estudio | 36 o más | $34.000 | $22.000 |

**Fundadores:** los primeros 10 profes, durante 6 meses. Se muestran siempre los dos precios y se avisa 30 días antes de que termine.

- Producto completo en todos los planes, **clases particulares incluidas**. **Sin comisión por transacción** — es el diferencial.
- El precio que ve el profe es final: sin cargos ni impuestos agregados.
- **Los montos no van en el código.** Se cambian a mano, con 30 días de aviso.

**La suscripción es del profe, no de cada escuela.** El plan sale de sumar los alumnos activos de todas sus escuelas.

**Alumno activo:** vino a una clase o tuvo un cargo en los últimos 30 días. Da igual si es de un grupo regular, una formación o una particular.
- **Dentro de una escuela** cuenta una sola vez, aunque vaya a varios grupos.
- **En varias escuelas del mismo profe** cuenta una vez por cada una: si va a tres, cuenta tres. No hay que comparar correos entre escuelas. (Confirmado el 30/12/2026.)

**El plan se asigna solo; el profe no lo elige.** Se cuenta unos días antes de cada cobro y se le avisa.

**Tolerancia del 10%:** hasta 16 en Esencial y 38 en Pro.
- Dentro del margen paga su plan por un solo cobro. Si al siguiente sigue arriba, sube.
- Si se pasa por más, sube en el próximo cobro.
- Para bajar no hay espera.

**Prueba:** 30 días, producto completo, sin tarjeta, desde que crea su primer grupo. Una por persona. La controla Tadán, no Mercado Pago. No hay plan gratuito permanente.

**El acceso depende de una fecha, "pagado hasta".**
- **No paga:** avisos y, a los 15 días, solo lectura. Sus alumnos no pierden el acceso y no se borra nada.
- **Baja:** no se cobra más, usa la app hasta el fin del mes pagado y después queda en solo lectura.
- **Arrepentimiento:** dentro de los 10 días de contratar, se devuelve la plata y se corta el acceso.

**Quién escribe el plan y el "pagado hasta":** solo el servidor. El profe los lee y no los modifica, y el modo solo lectura se controla en la base, no solo en las pantallas.

La integración con Mercado Pago Suscripciones va del 4/2 al 26/2/2027: no construirla antes. El receso (hasta dos meses al año sin cargo) queda afuera de la versión 1 y tiene que estar antes de diciembre de 2027.

---

## Orden de construcción

1. **Multi-tenant con aislamiento probado.**
2. **Formato `regular`.** Sin esto no hay producto para la mayoría del mercado.
3. **Conciliación de transferencias.**
4. **Nada más hasta tener tres profesores pagando.** Particulares, workshops y club de beneficios esperan.

---

## Cómo trabajar en este repo

- **No agregar funciones que no se pidieron.** Cada función de más es una semana que no se usa para vender.
- **No reescribir el front existente.** Las pantallas y componentes que vienen de la app anterior se reusan; solo cambia de dónde salen los datos.
- Cambios de esquema como **migraciones versionadas**, nunca editando tablas a mano en el panel.
- Antes de un cambio estructural, explicar en dos líneas qué se rompe y qué hay que volver a probar.
- Si una política de RLS se está volviendo enredada, es señal de que el modelo está mal. Frenar y revisar el modelo.

## Dos apps, dos despliegues

En este repo conviven dos productos. **No comparten raíz, ni dominio, ni archivo de configuración.**

| | Dónde vive | Config | Contra qué base |
|---|---|---|---|
| App de la comunidad (congelada) | tabachata-academy.com, Firebase Hosting | `firebase.json` | Firebase, producción |
| App nueva | Vercel, dominio propio | `vercel.json` | Supabase |

`src/main.tsx` decide cuál monta **por dominio**, no por una variable de entorno: una variable hay que acordarse de ponerla en cada despliegue, y el día que alguien se olvide, un dominio nuevo serviría la app de la comunidad contra el Firebase de producción. La lista de dominios de la comunidad está en `main.tsx`; `/comunidad` la abre a mano en localhost para arreglarle un bug.

**La política de seguridad de contenido (CSP) de `vercel.json` lista a qué servidores puede hablarle la app nueva.** Si algún día habla con uno nuevo, hay que agregarlo ahí. Un dominio que falta no rompe el build: rompe la app en producción, y el navegador bloquea las consultas sin que la app pueda hacer nada.

## Contexto del autor

Tomás no es desarrollador profesional: viene de consultoría y real estate corporativo, y construyó la primera versión con vibe coding. Está estudiando Data Analytics (SQL).

**Explicar en castellano qué hace cada política de seguridad y cada migración.** No hace falta que las escriba él, sí que las entienda para poder detectar cuando algo está mal.
