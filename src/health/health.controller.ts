import { Controller, Get } from '@nestjs/common';
import { StateService } from '../state/state.service';

const DEPLOYED_AT = new Date().toISOString();
const STARTED = Date.now();

@Controller()
export class HealthController {
  constructor(private readonly state: StateService) {}

  @Get()
  status(): Record<string, unknown> {
    return {
      ok: true,
      bot: 'DesahogAR',
      slug: 'desahogar',
      office: 'Diario emocional guiado por WhatsApp',
      version: '0.1.0',
      uptime_seconds: Math.round((Date.now() - STARTED) / 1000),
      active_phones_in_memory: this.state.activePhones(),
      deployed_at: DEPLOYED_AT,
    };
  }
}
