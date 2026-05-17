import { createHmac, timingSafeEqual } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { IntentService } from '../intent/intent.service';
import { IntentName } from '../intent/intents.config';
import { LlmService } from '../llm/llm.service';
import { CRISIS_REPLY, ONBOARDING } from '../llm/prompts/system.prompt';
import { AudioService } from '../media/audio.service';
import { KapsoClient } from '../kapso/kapso.client';
import { StateService } from '../state/state.service';

export interface ProcessInput {
  phone: string;
  message?: string;
  audioUrl?: string;
  messageId?: string;
}

export interface BotReply {
  text: string;
  intent: IntentName;
  latencyMs: number;
}

type Mood = 'verde' | 'amarillo' | 'rojo';

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);

  constructor(
    private readonly state: StateService,
    private readonly intent: IntentService,
    private readonly llm: LlmService,
    private readonly audio: AudioService,
    private readonly kapso: KapsoClient,
  ) {}

  verifySignature(rawBody: string, signature?: string): boolean {
    const secret = process.env.KAPSO_WEBHOOK_SECRET;
    if (!secret) return true; // dev mode: no secret configured
    if (!signature) return false;
    const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(expected);
    const b = Buffer.from(signature.replace(/^sha256=/, ''));
    return a.length === b.length && timingSafeEqual(a, b);
  }

  async process(input: ProcessInput): Promise<BotReply> {
    const started = Date.now();
    const { phone } = input;

    let text = input.message?.trim() ?? '';
    if (!text && input.audioUrl) {
      const transcript = await this.audio.transcribe(input.audioUrl);
      text = transcript?.trim() ?? '';
    }
    if (!text) {
      return this.finish(phone, 'smalltalk', 'No me llegó tu mensaje. Probá escribirme o mandame un audio cortito 🙂', started);
    }

    const state = this.state.get(phone);
    const intent = await this.intent.classify(text);

    if (intent === 'crisis') {
      return this.finish(phone, 'crisis', CRISIS_REPLY, started, text);
    }

    if (!state.onboarded) {
      state.onboarded = true;
      this.state.appendTurn(phone, { role: 'user', content: text });
      this.state.appendTurn(phone, { role: 'assistant', content: ONBOARDING });
      return { text: ONBOARDING, intent: 'smalltalk', latencyMs: Date.now() - started };
    }

    if (intent === 'checkin') {
      this.state.recordMood(phone, this.detectMood(text));
    }

    const context =
      intent === 'review' ? this.state.moodSummary(phone) : undefined;
    const reply = await this.llm.generateReply(intent, state.turns, text, context);
    return this.finish(phone, intent, reply, started, text);
  }

  async dispatch(input: ProcessInput): Promise<BotReply> {
    const reply = await this.process(input);
    await this.kapso.sendText(input.phone, reply.text);
    return reply;
  }

  private finish(
    phone: string,
    intent: IntentName,
    text: string,
    started: number,
    userText?: string,
  ): BotReply {
    if (userText) this.state.appendTurn(phone, { role: 'user', content: userText });
    this.state.appendTurn(phone, { role: 'assistant', content: text });
    const latencyMs = Date.now() - started;
    this.logger.log(JSON.stringify({ phone, intent, latency_ms: latencyMs }));
    return { text, intent, latencyMs };
  }

  private detectMood(text: string): Mood {
    const n = text.toLowerCase();
    const rojo = ['mal', 'horrible', 'pesimo', 'triste', 'angustia', 'ansios', 'no doy mas', 'deprim', 'llor'];
    const verde = ['bien', 'genial', 'content', 'feliz', 'tranquil', 'joya', 'barbaro'];
    if (rojo.some((k) => n.includes(k))) return 'rojo';
    if (verde.some((k) => n.includes(k))) return 'verde';
    return 'amarillo';
  }

  // Proactive daily check-in. On Vercel this requires Vercel Cron hitting an
  // endpoint; on a persistent host (Railway) this fires on its own.
  @Cron('0 21 * * *', { timeZone: 'America/Argentina/Buenos_Aires' })
  async dailyCheckin(): Promise<void> {
    if (!this.kapso.configured) return;
    const prompt =
      'Hola, soy DesahogAR 💛 ¿Cómo venís hoy? Contame en una palabra o mandame un audio, como te salga.';
    const phones = this.state.allPhones();
    this.logger.log(JSON.stringify({ event: 'daily_checkin', phones: phones.length }));
    for (const phone of phones) {
      await this.kapso.sendText(phone, prompt);
    }
  }
}
