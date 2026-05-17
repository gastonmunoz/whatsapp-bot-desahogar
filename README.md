# DesahogAR

> Tu diario emocional por WhatsApp: escribí o mandá un audio y ordená la cabeza.

**DesahogAR** es un bot de WhatsApp que funciona como un diario emocional guiado: la persona escribe o manda un audio para descargar lo que siente, hacer un check-in de ánimo o pedir un ejercicio para regularse. **No es terapia ni reemplaza a un psicólogo** — es un acompañamiento para el día a día y un puente para quienes están en una lista de espera o no pueden pagar una consulta.

**Oficio del bot:** Diario emocional guiado + registro de ánimo.

## La conversación

```
[21:00 — mensaje proactivo del bot]
Bot:     Hola, soy DesahogAR. ¿Cómo venís hoy?
         Contame en una palabra o mandame un audio, como te salga 🙂

Usuario: [audio] "hoy un día de mierda, me re puteó el jefe adelante
          de todos, me siento un inútil"

Bot:     Gracias por mandarme eso, no es fácil.
         Que te reten en público te dejó expuesto y encima cargando
         algo que ni era tuyo. Tiene sentido que te haya pegado.
         "Me siento un inútil" es lo que SENTÍS ahora, no lo que SOS.
         ¿Querés que lo dejemos anotado, o te tiro algo para bajar
         un cambio antes de dormir?

Usuario: tirame algo

Bot:     Probá esto, 2 minutos: pies en el piso, respirá contando 4
         al tomar aire y 6 al soltarlo, cinco veces. Mientras,
         escribime: ¿qué SÍ hiciste bien hoy, aunque sea chico?
```

## Stack

- **NestJS 11** (TypeScript strict), arquitectura por capas Controller → Service → Client.
- **Claude** vía Anthropic SDK: Haiku 4.5 clasifica intención, Sonnet 4.6 genera la respuesta.
- **OpenAI Whisper** para transcribir notas de audio.
- **Kapso** como pasarela de WhatsApp (webhook de entrada/salida).
- **State en memoria** — `Map<phone, ConversationState>`. Sin base de datos.
- Deploy serverless en **Vercel**.

> **MVP sin persistencia.** El estado vive en memoria y se reinicia con cada cold start de Vercel. Es aceptable para el MVP. Para producción, agregar Supabase para el historial de ánimo y los turnos de conversación.

## Intents que reconoce

| Intent | Qué hace |
|---|---|
| `checkin` | Registra el ánimo del día (🟢🟡🔴). |
| `vent` | Escucha y valida un desahogo, sin dar consejos no pedidos. |
| `grounding` | Ofrece un ejercicio concreto de regulación. |
| `review` | Resume el patrón de ánimo de los últimos días. |
| `crisis` | Detecta señales de riesgo y deriva a la **Línea 135**. Respuesta determinística, nunca delegada al LLM. |

## Setup local

```bash
npm install
cp .env.example .env   # completar las claves
npm run start:dev
```

El bot levanta en `http://localhost:3000`. Sin claves, corre en **modo degradado** (respuestas canned, sin llamadas a LLM) — útil para tests.

## Probar con curl

Endpoint MVP que corre el pipeline completo SIN llamar a Kapso y devuelve la respuesta del bot:

```bash
curl -X POST http://localhost:3000/api/test \
  -H "Content-Type: application/json" \
  -d '{"phone":"+5491150000000","message":"hoy fue un día durísimo, no doy más"}'
```

Respuesta:

```json
{
  "ok": true,
  "bot_response": "Te leo, y gracias por confiarme esto...",
  "intent_detected": "vent",
  "latency_ms": 842
}
```

Health check:

```bash
curl http://localhost:3000/
```

## Conectar a Kapso

1. Configurar el webhook de Kapso apuntando a `https://<tu-deploy>/api/webhook`.
2. Setear el `KAPSO_WEBHOOK_SECRET` (mismo valor en Kapso y en las env vars).
3. El webhook valida la firma HMAC-SHA256 (header `x-kapso-signature`), deduplica por `message.id` y aplica rate limit de 30 mensajes/min por teléfono.

## Variables de entorno

| Variable | Requerida | Uso |
|---|---|---|
| `ANTHROPIC_API_KEY` | sí (prod) | Claude Haiku + Sonnet. Sin ella corre degradado. |
| `OPENAI_API_KEY` | opcional | Transcripción de audios con Whisper. |
| `KAPSO_API_KEY` | sí (prod) | Enviar mensajes de WhatsApp. |
| `KAPSO_WEBHOOK_SECRET` | sí (prod) | Validar la firma del webhook entrante. |
| `KAPSO_BASE_URL` | no | Default `https://api.kapso.ai`. |

## Tests

```bash
npm test
```

Cubre: health `ok: true`, webhook 200 con firma válida, webhook 401 con firma inválida, `/api/test` con respuesta no vacía y derivación a la Línea 135 ante una señal de crisis.

## Proactividad

Hay un cron diario (21:00 ART) que manda el check-in. En Vercel los cron de `@nestjs/schedule` no corren de forma confiable en serverless — para producción, usar **Vercel Cron** apuntando a un endpoint, o desplegar en un host persistente (Railway).

## Aviso importante

DesahogAR es un companion de bienestar emocional, **no un servicio de salud mental ni terapia**. Ante cualquier señal de riesgo deriva a la Línea 135 (gratuita, CABA/GBA) y al 0800-345-1435 nacional.
