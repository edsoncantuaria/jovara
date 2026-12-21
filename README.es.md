<a id="readme-top"></a>

<p align="center">
  <img src="docs/assets/logo.svg" alt="Logo de Jovara: un talón de billete con una brújula" width="160">
</p>

<h1 align="center">Jovara</h1>

<p align="center">
  <strong>El asistente de WhatsApp con IA trilingüe (inglés, portugués, español) que responde en el idioma del visitante y deja la reserva en tu día.</strong><br>
  Para turismo, hotelería y negocios que atienden a extranjeros — con preguntas frecuentes, agendado simple y una persona que toma el control cuando importa.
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
  <a href="https://github.com/edsoncantuaria/jovara/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/badge/CI-GitHub_Actions-informational"></a>
  <img alt="Pruebas: 218 (94 Vitest + 124 Playwright)" src="https://img.shields.io/badge/pruebas-218-informational">
  <img alt="Licencia MIT" src="https://img.shields.io/badge/licencia-MIT-informational">
</p>

> [!IMPORTANT]
> Una instalación nueva llega vacía y envía mensajes y cobros reales a través de los
> proveedores que configures. Nada se simula: lo que no esté configurado falla a la vista.
> El estudio "Ateliê Horizonte" de las capturas es un ejemplo ficticio, cargado solo a pedido.

<p align="center">
  <img src="docs/assets/preview.gif" alt="Landing de Jovara: el itinerario de ejemplo se despliega línea a línea, el talón se desliza y el sello CONFIRMADO se asienta" width="760">
</p>

## Qué es

Jovara es un asistente de WhatsApp para turismo, hotelería y otros negocios que atienden a
extranjeros y pierden reservas por idioma y por
horario: la cliente escribe en español a medianoche, el dueño responde horas después en
el idioma equivocado, y el horario ya se fue. Jovara lee el mensaje, responde desde una
lista aprobada en el idioma de la cliente, ofrece los horarios libres de la agenda real,
reserva el que ella elija y pasa la conversación a una persona siempre que la pregunta
no esté en la lista aprobada — reembolsos, quejas, cualquier cosa con dinero o
sentimiento.

El equipo lee cada mensaje traducido, con el original a un toque, responde en su propio
idioma, revisa la vista previa traducida antes de enviar (o edita la traducción
directamente) y toma el chat con un botón. Mientras una persona está al mando, Jovara
guarda silencio y vuelve cuando la conversación se le devuelve.

Es una aplicación Node.js completa: cuentas propias con recuperación de contraseña,
acceso limitado al dueño de los datos, interfaz trilingüe y pagos en cuotas con tarjeta
o en partes, con recibos.

### Qué no es

- No es un bot simple de menú de barrio ni un vendedor multicanal con embudo: un canal
  (WhatsApp), tres idiomas, preguntas frecuentes, agendado simple y paso a una persona.
- No es un constructor de bots sin código: las respuestas aprobadas y el flujo del menú
  se editan en el producto, pero no hay lienzo de arrastrar y soltar.
- No es una herramienta de marketing masivo: sin campañas ni envíos masivos.
- No es un puente no oficial de WhatsApp: los proveedores son WAHA (autoalojado) y la
  Meta Cloud API, ambos con webhooks verificados por firma.
- No es un procesador de pagos: Mercado Pago cobra y confirma. Los reembolsos de
  reservas de clientes son recordatorios para el equipo; el dinero se devuelve por fuera de Jovara.

## Inicio rápido

```bash
npm ci
cp .env.example .env   # completa lo que vayas a usar
npm run dev            # http://127.0.0.1:8788
```

Crea tu cuenta en `/entrar.html?modo=criar`. Al arrancar, el servidor lista lo que falta
configurar.

### Datos de ejemplo (opcional)

Para conocer las pantallas con un estudio ficticio, elige tus propias credenciales y
ejecuta, en una instancia **sin** credenciales de WhatsApp:

```bash
DEMO_EMAIL=tu@tudominio.com DEMO_PASSWORD='una-clave-larga' npm run seed:demo
```

La página pública solo ofrece la caja "pregunta tú" cuando existe esa cuenta de ejemplo.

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
| Recuperar la contraseña con un enlace de un solo uso por correo                                | entrada → Recuperar contraseña; `e2e/flows.spec.ts`                                     |
| Comprobar que la IA nunca cita un precio no aprobado                                           | Automatizar → Probar; `test/unit/domain.test.ts`                                        |

## Qué hace

- **Bandeja**: tres columnas (lista, conversación, ficha de la cliente), filtros de no
  leídas, esperando al equipo, con Jovara, asignadas y resueltas, búsqueda por nombre,
  teléfono e idioma, notas internas, respuestas rápidas, adjuntos por nombre de archivo.
- **Agenda**: una vista del día por persona, solo horas enteras libres, reserva manual desde el mostrador y, pasada la hora, marcar como atendida o ausencia (reprogramar y cancelar quedan bloqueados después).
- **Automatización**: respuestas aprobadas con palabras clave por idioma, servicios con
  duración, precio aprobado, capacidad y responsable, un flujo de menú que la cliente
  recorre por número y una pantalla de ensayo que ejecuta el motor real.
- **Informes**: reservas hechas por Jovara, valor reservado a precio de lista, tasa de
  resolución, motivos del traspaso que abren la bandeja filtrada, mensajes por idioma
  con comparación de períodos y exportación CSV. Copia de la cuenta: JSON completo (negocio,
  servicios, respuestas, clientes, conversaciones con mensajes, reservas, recibos; sin secretos) y
  CSV de reservas y conversaciones, con fórmulas de hoja de cálculo neutralizadas.
- **Pagos**: dos planes anuales (Studio, Team), al contado / 2–12 cuotas / mitad ahora /
  parte ahora, Mercado Pago Checkout Pro por cuota, recibos con saldo, plan activo solo
  cuando está pagado por completo. Una factura abierta puede cancelarse: las partes pagadas y sus
  recibos se mantienen, las abiertas dejan de aceptar checkout.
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
| Los webhooks de WAHA y Meta rechazan peticiones sin firma; los acuses actualizan el mensaje                                        | [`test/integration/webhooks.test.ts`](test/integration/webhooks.test.ts)                                                                   |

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

- Node.js **22.13+** (usa el `node:sqlite` incluido) y npm, o Docker con Compose
- Un dominio con HTTPS en producción (los proveedores solo llaman webhooks `https`)
- Chromium de Playwright (`npx playwright install chromium`) y, opcionalmente, ffmpeg

## Configuración

Copia `.env.example` a `.env`. Un valor vacío significa por defecto o apagado.

| Variable                                                                                                                                            | Qué es                                                                                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `APP_URL`                                                                                                                                           | Dirección pública, p. ej. `https://jovara.tudominio.com`. Se usa en los enlaces de correo, webhooks y retornos de pago. Con `https`, la cookie de sesión sale `Secure`. |
| `HOST`, `PORT`                                                                                                                                      | Dónde escucha el servidor (por defecto `127.0.0.1:8788`).                                                                                                               |
| `DATABASE_FILE`                                                                                                                                     | Archivo SQLite (por defecto `data/alba.sqlite`).                                                                                                                        |
| `COOKIE_SECURE`                                                                                                                                     | `1`/`0` para cambiar la elección automática.                                                                                                                            |
| `TRUST_PROXY`                                                                                                                                       | `1` detrás de un proxy inverso, para que el límite de tasa vea la IP del cliente. Vacío si la app está expuesta directamente.                                           |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `SMTP_FROM`                                                                      | Correo de recuperación de contraseña. Host y remitente son obligatorios; puerto 587 por defecto; `SMTP_SECURE=1` en el puerto 465.                                      |
| `META_ACCESS_TOKEN`, `META_APP_SECRET`, `META_VERIFY_TOKEN`                                                                                         | Meta Cloud API.                                                                                                                                                         |
| `META_TEMPLATE_NAME`, `META_GRAPH_VERSION`, `META_API_BASE`                                                                                         | Plantilla aprobada (por defecto `resume_conversation`) y ajustes de la API.                                                                                             |
| `WAHA_URL`, `WAHA_API_KEY`, `WAHA_SESSION`, `WAHA_HMAC_KEY`                                                                                         | WAHA. La clave HMAC es obligatoria para aceptar mensajes entrantes.                                                                                                     |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET`, `MERCADOPAGO_API_BASE`                                                                    | Pagos. Las dos credenciales son obligatorias.                                                                                                                           |
| `PLAN_STUDIO_CENTS`, `PLAN_TEAM_CENTS`                                                                                                              | Precio anual de los planes en centavos de real (por defecto `89000`, `169000`; mínimo `10000`).                                                                         |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_FALLBACK_MODEL`, `OPENROUTER_BASE_URL`, `OPENROUTER_USD_PER_M_IN`, `OPENROUTER_USD_PER_M_OUT` | Respuestas y traducción con IA; los dos precios solo alimentan la estimación de costo.                                                                                  |
| `DEMO_EMAIL`, `DEMO_PASSWORD`                                                                                                                       | Solo las lee `npm run seed:demo`.                                                                                                                                       |

### Cómo obtener cada credencial

- **SMTP**: tu proveedor de correo. En Gmail, activa la verificación en dos pasos y crea una
  _contraseña de aplicación_; usa `smtp.gmail.com`, puerto `587`, tu dirección como usuario.
- **Meta Cloud API**: en [developers.facebook.com](https://developers.facebook.com) crea una
  app Business y añade _WhatsApp_. Token: un token permanente de _usuario del sistema_ con
  `whatsapp_business_messaging`. `META_APP_SECRET`: _Configuración de la app → Básica_.
  `META_VERIFY_TOKEN`: invéntalo (`openssl rand -hex 32`). En _WhatsApp → Configuración_,
  usa `APP_URL/api/webhooks/meta` como URL de devolución con ese token y suscribe
  `messages`. Pega el **ID del número de teléfono** en Jovara → Ajustes. Crea una plantilla
  sin variables llamada `resume_conversation` en `en`, `es` y `pt_BR` para respuestas tras 24 h.
- **WAHA** (no oficial; el número puede ser bloqueado): ejecuta
  [WAHA](https://waha.devlike.pro), usa su clave de API en `WAHA_API_KEY`, genera
  `WAHA_HMAC_KEY` con `openssl rand -hex 32` y configura el webhook de la sesión con la URL
  que muestra Jovara → Ajustes, eventos `message` y `message.ack`, y el mismo valor como clave
  HMAC. Una sesión de WAHA atiende un negocio.
- **Mercado Pago**: en [Tus integraciones](https://www.mercadopago.com.br/developers/panel/app)
  copia el _Access token_ de producción. En _Webhooks_, registra
  `APP_URL/api/webhooks/mercadopago` para _Pagos_ y copia la _firma secreta_. Los intereses
  de las cuotas con tarjeta se definen en tu cuenta de Mercado Pago.
- **OpenRouter**: crea una clave con límite de gasto en
  [openrouter.ai/keys](https://openrouter.ai/keys).

## Deploy

Un servidor, un archivo SQLite, un operador. El registro está abierto a quien entre al sitio.

### Docker Compose

```bash
git clone https://github.com/edsoncantuaria/jovara.git && cd jovara
cp .env.example .env && chmod 600 .env   # define APP_URL=https://tu-dominio y los proveedores
docker compose up -d --build
curl http://127.0.0.1:8788/api/health
```

La app escucha solo en el loopback del host. Pon HTTPS delante con
[`deploy/Caddyfile`](deploy/Caddyfile) (`sudo cp deploy/Caddyfile /etc/caddy/Caddyfile`,
edita el dominio, `sudo systemctl reload caddy`) o [`deploy/nginx.conf`](deploy/nginx.conf)
con `certbot --nginx`.

```bash
# copia de seguridad (prográmala con cron) y copia fuera del servidor
docker compose exec alba node --import tsx scripts/backup.ts /data/backups
docker compose cp alba:/data/backups ./backups

# restaurar
docker compose stop alba
docker compose run --rm alba sh -c 'cp /data/backups/ARCHIVO.sqlite /data/alba.sqlite && rm -f /data/alba.sqlite-wal /data/alba.sqlite-shm'
docker compose start alba

# actualizar
git pull && docker compose up -d --build
```

### systemd en un VPS

Con Node.js 22 instalado en `/usr/bin/node`:

```bash
sudo useradd --system --home /var/lib/alba --shell /usr/sbin/nologin alba
sudo git clone https://github.com/edsoncantuaria/jovara.git /opt/alba
cd /opt/alba && sudo npm ci --omit=dev
sudo install -D -m 600 .env.example /etc/alba/alba.env
sudoedit /etc/alba/alba.env   # APP_URL, DATABASE_FILE=/var/lib/alba/alba.sqlite, TRUST_PROXY=1, proveedores
sudo cp deploy/alba.service deploy/alba-backup.service deploy/alba-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now alba alba-backup.timer
journalctl -u alba -n 30
```

Después configura el proxy inverso como arriba. La copia se hace cada día en
`/var/lib/alba/backups` (se guardan 14 días); cópiala a otra máquina. Para restaurar:
`sudo systemctl stop alba`, copia el respaldo sobre `alba.sqlite` (dueño `alba`), borra
`alba.sqlite-wal` y `alba.sqlite-shm` y arranca de nuevo. Para actualizar: `sudo git pull &&
sudo npm ci --omit=dev && sudo systemctl restart alba`.

## Cómo probar

Los mismos comandos que ejecuta el CI:

```bash
npm run check        # typecheck + lint
npm run format:check
npm test             # 94 pruebas de unidad e integración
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

**¿Necesita una cuenta de WhatsApp Business para probarlo?** No. Carga los datos de
ejemplo: la bandeja, la agenda y los informes funcionan sin proveedor. Los mensajes aparecen como no entregados.

**¿Cuánto cuesta la IA?** Sin `OPENROUTER_API_KEY`, nada — solo responde la lista
aprobada. Con ella, la pantalla de ajustes muestra el costo estimado por 100 mensajes a
partir de las variables de precio de `.env.example`; la estimación es un cálculo, no una
medición, y el precio de los modelos cambia.

**¿Se puede usar para un negocio real?** Sí: sigue el [Deploy](#deploy) en tu servidor y
conecta tus proveedores.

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

Sin telemetría ni analíticas. La base es un archivo local bajo tu control. Solo se tocan
los proveedores que configures: tu proveedor de WhatsApp, tu servidor SMTP, OpenRouter
cuando hay clave y Mercado Pago cuando los pagos están activados.

---

Hecho por Edson Cantuaria · [edsondev.com.br](https://edsondev.com.br). El Ateliê
Horizonte y sus clientes son ficticios.
