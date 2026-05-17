import Anthropic from '@anthropic-ai/sdk';
import { Injectable, Logger } from '@nestjs/common';
import { INTENTS, IntentName } from '../intent/intents.config';
import { buildSystemPrompt } from './prompts/system.prompt';

export interface Turn {
  role: 'user' | 'assistant';
  content: string;
}

const HAIKU = 'claude-haiku-4-5';
const SONNET = 'claude-sonnet-4-6';

@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);
  private readonly client: Anthropic | null;

  constructor() {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    this.client = apiKey ? new Anthropic({ apiKey }) : null;
    if (!this.client) {
      this.logger.warn('ANTHROPIC_API_KEY ausente: corriendo en modo degradado.');
    }
  }

  get enabled(): boolean {
    return this.client !== null;
  }

  async classifyIntent(message: string): Promise<IntentName | null> {
    if (!this.client) return null;
    const names = INTENTS.map((i) => i.name).join(', ');
    const list = INTENTS.map((i) => `- ${i.name}: ${i.description}`).join('\n');
    try {
      const res = await this.client.messages.create({
        model: HAIKU,
        max_tokens: 12,
        system: `Clasificá el mensaje del usuario en UNA de estas intenciones:\n${list}\n\nRespondé SOLO con el nombre exacto de la intención (${names}).`,
        messages: [{ role: 'user', content: message }],
      });
      const raw = this.firstText(res).trim().toLowerCase();
      const match = INTENTS.find((i) => raw.includes(i.name));
      return match ? match.name : null;
    } catch (err) {
      this.logger.error(`classifyIntent falló: ${String(err)}`);
      return null;
    }
  }

  async generateReply(
    intent: IntentName,
    history: Turn[],
    message: string,
    context?: string,
  ): Promise<string> {
    if (!this.client) return this.fallbackReply(intent);
    try {
      const messages: Anthropic.MessageParam[] = [
        ...history.map((t) => ({ role: t.role, content: t.content })),
        { role: 'user' as const, content: message },
      ];
      const res = await this.client.messages.create({
        model: SONNET,
        max_tokens: 320,
        system: buildSystemPrompt(intent, context),
        messages,
      });
      const text = this.firstText(res).trim();
      return text.length > 0 ? text : this.fallbackReply(intent);
    } catch (err) {
      this.logger.error(`generateReply falló: ${String(err)}`);
      return this.fallbackReply(intent);
    }
  }

  private firstText(res: Anthropic.Message): string {
    const block = res.content.find((b) => b.type === 'text');
    return block && block.type === 'text' ? block.text : '';
  }

  private fallbackReply(intent: IntentName): string {
    switch (intent) {
      case 'grounding':
        return 'Probá esto, dos minutos: apoyá los pies en el piso, tomá aire contando hasta 4 y soltalo contando hasta 6. Repetilo cinco veces. ¿Cómo te quedó el cuerpo después?';
      case 'review':
        return 'Te fui anotando cómo venías cada día. Lo importante es que estás registrando lo que sentís, y eso ya es cuidarte. ¿Querés contarme cómo estás hoy?';
      case 'vent':
        return 'Te leo, y gracias por confiarme esto. Tiene todo el sentido que te pese. ¿Querés que lo dejemos anotado y nada más, o preferís que te acerque algo para estar un poco mejor?';
      case 'smalltalk':
        return 'Hola, qué bueno tenerte por acá 💛 ¿Cómo venís hoy?';
      default:
        return 'Gracias por contarme cómo venís. Lo dejo anotado. Si querés profundizar en algo, acá estoy para escucharte.';
    }
  }
}
