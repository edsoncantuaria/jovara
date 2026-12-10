<a id="readme-top"></a>

<p align="center">
  <img src="docs/assets/logo.svg" alt="Logo de Alba: un sol apoyado en la línea del horizonte" width="160">
</p>

<h1 align="center">Alba</h1>

<p align="center">
  <strong>La asistente de WhatsApp que responde en el idioma de tu cliente y deja la reserva en tu día.</strong><br>
  Para estudios, guías y talleres pequeños que atienden a turistas y clientes locales — con preguntas frecuentes, agendado simple y una persona que toma el control cuando importa.
</p>

<p align="center">
  <a href="#inicio-r%C3%A1pido">Inicio rápido</a> ·
  <a href="#qu%C3%A9-es">Qué es</a> ·
  <a href="#funciones">Funciones</a> ·
  <a href="#qu%C3%A9-valida">Qué valida</a> ·
  <a href="#c%C3%B3mo-probar">Cómo probar</a> ·
  <a href="#licencia">Licencia</a>
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="README.pt-BR.md">Português</a> · Español
</p>

<p align="center">
  <a href="https://github.com/edsoncantuaria/alba/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/badge/CI-GitHub_Actions-informational"></a>
  <img alt="Pruebas: 200 (76 Vitest + 124 Playwright)" src="https://img.shields.io/badge/pruebas-200-informational">
  <img alt="Licencia MIT" src="https://img.shields.io/badge/licencia-MIT-informational">
</p>

> [!IMPORTANT]
> Todo aquí funciona con **datos ficticios** del estudio de demostración "Ateliê
> Horizonte" (cerámica en Paraty). No se envía nada a WhatsApp, no se cobra ningún
> modelo sin clave de API, y los precios de los planes son valores de demostración, por
> confirmar. Alba es un producto que funciona de verdad, no un servicio de consultoría.

<p align="center">
  <img src="docs/assets/preview.gif" alt="Landing de Alba: al desplazarte, la franja del horizonte funciona como el reloj del día de demostración, moviendo el sol de 9:00 a 18:00" width="760">
</p>

## Qué es

Alba es una asistente de WhatsApp para negocios que pierden reservas por idioma y por
horario: la cliente escribe en español a medianoche, el dueño responde horas después en
el idioma equivocado, y el horario ya se fue. Alba lee el mensaje, responde desde una
lista aprobada en el idioma de la cliente, ofrece los horarios libres de la agenda real,
reserva el que ella elija y pasa la conversación a una persona siempre que la pregunta
no esté en la lista aprobada — reembolsos, quejas, cualquier cosa con dinero o
sentimiento.

El equipo lee cada mensaje traducido, con el original a un toque, responde en su propio
idioma, revisa la vista previa traducida antes de enviar (o edita la traducción
directamente) y toma el chat con un botón. Mientras una persona está al mando, Alba
guarda silencio y vuelve cuando la conversación se le devuelve.

Es una aplicación Node.js completa: cuentas propias con recuperación de contraseña,
acceso limitado al dueño de los datos, interfaz trilingüe, pagos por cuotas con
recibos y una demostración determinística que funciona sin conexión desde un clon limpio.

### Qué no es

- No es un constructor de bots sin código: las respuestas aprobadas y el flujo del menú
  se editan en el producto, pero no hay lienzo de arrastrar y soltar.
- No es una herramienta de marketing masivo: sin campañas ni envíos masivos.
- No es un puente no oficial de WhatsApp: los proveedores son WAHA (autoalojado) y la
  Meta Cloud API, ambos con webhooks verificados por firma.
- No es software que mueve dinero: los enlaces de checkout de Mercado Pago se generan y
  se confirman por webhook, pero los reembolsos se registran como recordatorio para el
  equipo — el dinero se devuelve por fuera de Alba.

## Inicio rápido

```bash
npm ci
npm run seed:demo
npm run dev
```

Abre `http://127.0.0.1:8788`. La cuenta de demostración la crea el script de seed:

```
demo account created: demo@alba.test (password in the README)
```

Entra con **demo@alba.test / demo-alba-2026** (las credenciales de demostración viven
solo aquí y en `scripts/seed-demo.ts` — nunca se muestran en pantalla). La bandeja
abre con 37 conversaciones, un día agendado y la pantalla de plan, todo ficticio y
derivado de la misma seed, con el reloj fijado el jueves 10 de diciembre de 2026, 14:30.
Sin claves de API, la asistente responde solo desde la lista aprobada y la pantalla de
recuperación avisa que el servidor no puede enviar correo — dos comportamientos
honestos, ambos cubiertos por pruebas.

## Funciones

| Puedes verificar                                                                               | Dónde                                                                                   |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Responder a una cliente en español desde la lista aprobada y pasar un reembolso al equipo      | bandeja → conversación; `test/integration/conversations.test.ts`                        |
| Reservar, reprogramar, cancelar con nota de reembolso; el horario doble se rechaza             | agenda; `test/integration/bookings.test.ts`                                             |
| Responder traducido, editar la vista previa o escribir directamente en el idioma de la cliente | conversación → Respuesta; `test/integration/conversations.test.ts`, `e2e/flows.spec.ts` |
| Pagar un plan en 2–12 cuotas, la mitad ahora, o una parte ahora y el resto después             | pantalla Plan; `test/integration/billing.test.ts`                                       |
| Ver recibos con historial de cuotas y saldo                                                    | pantalla Plan → recibos                                                                 |
| Comparar períodos y exportar informes en CSV                                                   | informes; `e2e/behavior.spec.ts`                                                        |
| Cambiar toda la interfaz entre inglés, portugués y español                                     | selector del encabezado; `public/js/i18n.js`                                            |
| Recuperar la contraseña con un enlace de un solo uso por correo                                | entrada → Olvidé mi contraseña; `e2e/flows.spec.ts`                                     |
| Comprobar que la IA nunca cita un precio no aprobado                                           | Automatizar → Probar; `test/unit/domain.test.ts`                                        |

## Qué hace

- **Bandeja**: tres columnas (lista, conversación, ficha de la cliente), filtros de no
  leídas, esperando al equipo, con Alba, conmigo y resueltas, búsqueda por nombre,
  teléfono e idioma, notas internas, respuestas rápidas, adjuntos por nombre de archivo.
- **Agenda**: un horizonte por persona y por día, solo horas enteras libres, el horario
  confirmado sube a la línea, reserva manual desde el mostrador.
- **Automatización**: respuestas aprobadas con palabras clave por idioma, servicios con
  duración, precio aprobado, capacidad y responsable, un flujo de menú que la cliente
  recorre por número y una pantalla de ensayo que ejecuta el motor real.
- **Informes**: reservas hechas por Alba, valor reservado a precio de lista, tasa de
  resolución, motivos del traspaso que abren la bandeja filtrada, mensajes por idioma
  con comparación de períodos y exportación CSV.
- **Pagos**: dos planes anuales (Studio, Team), al contado / 2–12 cuotas / mitad ahora /
  parte ahora, Mercado Pago Checkout Pro por cuota, recibos con saldo, plan activo solo
  cuando está pagado por completo.
- **Cuentas**: registro, entrada, recuperación de contraseña por enlace de un solo uso
  por correo, cookies de sesión, límite de tasa en las rutas sensibles, acceso limitado
  al dueño.

## Qué valida

| Validación                                                                                                                         | Prueba                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Los horarios libres son enteros, dentro del horario comercial y por responsable; el día cerrado y los días pasados no ofrecen nada | [`test/unit/domain.test.ts`](test/unit/domain.test.ts)                                                                                     |
| Un inicio superpuesto se rechaza para la misma persona; reprogramar libera el horario                                              | [`test/unit/domain.test.ts`](test/unit/domain.test.ts), [`test/integration/bookings.test.ts`](test/integration/bookings.test.ts)           |
| El fraccionamiento acepta solo 2–12 cuotas y montos parciales válidos; las partes siempre suman el total                           | [`test/unit/domain.test.ts`](test/unit/domain.test.ts)                                                                                     |
| Firma de webhook errada y monto divergente se rechazan; el reenvío sigue idempotente                                               | [`test/integration/billing.test.ts`](test/integration/billing.test.ts)                                                                     |
| Un negocio nunca lee ni cambia las conversaciones, reservas o cuotas de otro                                                       | [`test/integration/conversations.test.ts`](test/integration/conversations.test.ts), [`e2e/access.spec.ts`](e2e/access.spec.ts)             |
| Entrada limitada por IP; cinco fallos bloquean la cuenta hasta que la ventana pase                                                 | [`test/integration/auth.test.ts`](test/integration/auth.test.ts)                                                                           |
| La recuperación envía un enlace de un solo uso, rechaza tokens cortos/expirados y cierra las sesiones antiguas                     | [`test/integration/auth.test.ts`](test/integration/auth.test.ts), [`e2e/flows.spec.ts`](e2e/flows.spec.ts)                                 |
| Escrituras de otro origen sin JSON se rechazan; se envían cabeceras de seguridad                                                   | [`test/integration/auth.test.ts`](test/integration/auth.test.ts)                                                                           |
| El borrador del modelo que cita un precio no aprobado nunca llega a la cliente                                                     | [`test/unit/domain.test.ts`](test/unit/domain.test.ts), [`test/integration/conversations.test.ts`](test/integration/conversations.test.ts) |
| Una segunda entrega del mismo webhook se ignora; una clave errada se rechaza                                                       | [`test/integration/conversations.test.ts`](test/integration/conversations.test.ts)                                                         |
| Sin desplazamiento horizontal en 390/768/1366/1440; sin violaciones graves de axe; el movimiento reducido apaga toda animación     | [`e2e/screens.spec.ts`](e2e/screens.spec.ts), [`e2e/behavior.spec.ts`](e2e/behavior.spec.ts)                                               |

## Capturas

| Pantalla                  | English                                            | Português                                                | Español                                                  |
| ------------------------- | -------------------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------- |
| Landing                   | ![Landing](docs/screenshots/landing.png)           | ![Landing pt](docs/screenshots/landing-pt.png)           | ![Landing es](docs/screenshots/landing-es.png)           |
| Bandeja                   | ![Bandeja](docs/screenshots/inbox.png)             | ![Bandeja pt](docs/screenshots/inbox-pt.png)             | ![Bandeja es](docs/screenshots/inbox-es.png)             |
| Conversación              | ![Conversación](docs/screenshots/conversation.png) | ![Conversación pt](docs/screenshots/conversation-pt.png) | ![Conversación es](docs/screenshots/conversation-es.png) |
| Agenda                    | ![Agenda](docs/screenshots/schedule.png)           | ![Agenda pt](docs/screenshots/schedule-pt.png)           | ![Agenda es](docs/screenshots/schedule-es.png)           |
| Informes                  | ![Informes](docs/screenshots/reports.png)          | ![Informes pt](docs/screenshots/reports-pt.png)          | ![Informes es](docs/screenshots/reports-es.png)          |
| Plan y pagos              | ![Plan](docs/screenshots/plan.png)                 | ![Plan pt](docs/screenshots/plan-pt.png)                 | ![Plan es](docs/screenshots/plan-es.png)                 |
| Bandeja en móvil (390 px) | ![Móvil](docs/screenshots/mobile-inbox.png)        | —                                                        | —                                                        |

## Requisitos

- Node.js **22.13+** (usa el `node:sqlite` integrado)
- npm (viene con Node)
- Chromium para Playwright (instalado con `npx playwright install chromium`)
- ffmpeg, opcional, solo para regenerar `docs/assets/preview.gif`

## Instalación

```bash
git clone https://github.com/edsoncantuaria/alba.git
cd alba
npm ci
```

No hace falta ningún `.env` para la demostración. Copia `.env.example` a `.env` solo al
conectar proveedores reales (OpenRouter, SMTP, WAHA/Meta, Mercado Pago); cada variable
está documentada por nombre en ese archivo.

## Ejecutar desde el código

```bash
npm run seed:demo   # crea data/alba.sqlite con el estudio ficticio
npm run dev         # http://127.0.0.1:8788 (modo watch)
npm start           # sin watch
```

Conecta un proveedor de WhatsApp apuntando `WAHA_URL` (o las variables de Meta) a tu
instancia; los webhooks quedan en `/api/webhooks/waha` y `/api/webhooks/meta`. Define
`OPENROUTER_API_KEY` para que la asistente redacte respuestas libres — sin ella, el
motor responde solo desde la lista aprobada, que también es su comportamiento cuando el
modelo falla.

## Cómo probar

Los mismos comandos que ejecuta el CI:

```bash
npm run check        # typecheck + lint
npm run format:check
npm test             # 76 pruebas de unidad e integración
npm run test:e2e     # 124 pruebas de Playwright en 390, 768, 1366 y 1440
```

`npm run test:e2e` levanta su propio servidor con dobles locales de todos los
proveedores y reloj fijo, así que pasa desde un clon limpio, sin red y sin secretos. La
imagen de este README se regenera con `npm run screenshots` (graba `capturas/` y, con
ffmpeg, `docs/assets/preview.gif`). `npm run measure` imprime el informe de tamaño de
código que se acompaña en [`docs/decisions.md`](docs/decisions.md).

## Decisiones

| Carpeta                                                  | Por qué                                                                            |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `src/domain/`                                            | Reglas puras (agenda, fraccionamiento, motor, guardrail) — sin E/S, todas probadas |
| `src/data/`                                              | Un archivo por agregado; el SQL vive aquí y en ningún otro lugar                   |
| `src/services/`                                          | Casos de uso; las rutas quedan finas                                               |
| `src/routes/`                                            | Validan la entrada, llaman a los servicios, responden JSON                         |
| `src/ai/`, `src/providers/`, `src/billing/`, `src/mail/` | Adaptadores; cada proveedor detrás de un doble de prueba                           |
| `public/`                                                | Un HTML por pantalla; módulos JS puros; sin paso de build                          |
| `migrations/`                                            | SQL numerado, aplicado por `src/db/migrate.ts`                                     |
| `scripts/stack.ts`                                       | Una pila local: app + dobles, usada por e2e y por las capturas                     |

Más contexto en [`docs/decisions.md`](docs/decisions.md) (n8n como repositorio de
referencia, por qué `node:sqlite`, por qué sin framework de frontend).

## i18n

La interfaz sale en inglés (predeterminado), portugués y español; el selector del
encabezado guarda la elección en `localStorage` y `?lang=` la sobreescribe para
enlaces. El idioma de la cliente se detecta por conversación (EN, pt-BR, ES con
alternativa) y la asistente responde en el idioma en que la cliente escribió. El texto
del bot vive en `src/data/catalog.ts` y `src/seed/demo-data.ts`; las cadenas de UI en
`public/js/i18n.js` y en las llamadas `A.L(...)` de cada pantalla.

## Preguntas frecuentes

**¿Necesita una cuenta de WhatsApp Business para probarlo?** No. Ejecuta la seed de
demostración: la bandeja, la agenda y los informes funcionan sin conexión. Un proveedor
solo hace falta para la entrega real de mensajes.

**¿Cuánto cuesta la IA?** Sin `OPENROUTER_API_KEY`, nada — solo responde la lista
aprobada. Con ella, la pantalla de ajustes muestra el costo estimado por 100 mensajes a
partir de las variables de precio de `.env.example`; la estimación es un cálculo, no una
medición, y el precio de los modelos cambia.

**¿Puedo usarlo para un negocio real?** El código tiene forma de producción
(autenticación, aislamiento, límites, webhooks verificados por firma), pero sale con
datos ficticios y sin historia de hospedaje: lo ejecutas en tu servidor y conectas tus
proveedores.

**¿Por qué la asistente traspasa tantas conversaciones?** Por regla: reembolsos,
quejas, cualquier cosa fuera de la lista aprobada. Traspasar en silencio es una
función, no un fallo.

## Hoja de ruta

- [x] Asistente trilingüe (EN, pt-BR, ES) con respuestas aprobadas y flujo de menú
- [x] Agendado con horas enteras libres, reprogramar, cancelar y nota de reembolso
- [x] Bandeja de equipo con vista previa de traducción y tomar/devolver conversación
- [x] Pagos en partes (2–12x, mitad, parcial) con recibos y confirmación por webhook
- [x] Informes con comparación de períodos y exportación CSV
- [x] Cuentas propias, recuperación de contraseña, acceso por dueño, límite de tasa
- [ ] Transcripción de notas de voz
- [ ] Negocios con varios números
- [ ] Mensajes de recordatorio antes de cada horario

## Contribuir

Lee [`CONTRIBUTING.md`](CONTRIBUTING.md) para los comandos, la estructura y lo que se
espera de las pruebas. Los reportes de bug siguen la plantilla de issue. Los temas de
seguridad van en privado al contacto de [`SECURITY.md`](SECURITY.md).

## Licencia

[MIT](LICENSE) © Edson Cantuaria A. Neto.

## Privacidad

Sin telemetría, sin analíticas, sin peticiones a terceros en ejecución. La base de la
demostración es local (`data/alba.sqlite`, fuera de git). En producción solo se tocan
los proveedores que configures: tu proveedor de WhatsApp, tu servidor SMTP, OpenRouter
cuando hay clave y Mercado Pago cuando los pagos están activados.

---

Hecho por Edson Cantuaria · [edsondev.com.br](https://edsondev.com.br). El Ateliê
Horizonte, sus clientes y sus precios son ficticios.
