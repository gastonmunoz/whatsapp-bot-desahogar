import { Injectable } from '@nestjs/common';
import { LlmService } from '../llm/llm.service';
import {
  CRISIS_KEYWORDS,
  HELP_TRIGGER,
  INTENTS,
  IntentName,
} from './intents.config';

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

@Injectable()
export class IntentService {
  constructor(private readonly llm: LlmService) {}

  isCrisis(message: string): boolean {
    const n = normalize(message);
    if (n.trim() === HELP_TRIGGER) return true;
    return CRISIS_KEYWORDS.some((k) => n.includes(normalize(k)));
  }

  async classify(message: string): Promise<IntentName> {
    if (this.isCrisis(message)) return 'crisis';

    if (this.llm.enabled) {
      const intent = await this.llm.classifyIntent(message);
      if (intent) return intent;
    }
    return this.keywordClassify(message);
  }

  private keywordClassify(message: string): IntentName {
    const n = normalize(message);
    for (const def of INTENTS) {
      if (def.keywords.some((k) => n.includes(normalize(k)))) return def.name;
    }
    // A bare message with emotional weight defaults to vent, short ones to checkin.
    return n.length > 60 ? 'vent' : 'checkin';
  }
}
