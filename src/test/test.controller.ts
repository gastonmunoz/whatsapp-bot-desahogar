import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { TestRequest } from '../webhook/dto/kapso-payload.dto';
import { WebhookService } from '../webhook/webhook.service';

@Controller('api/test')
export class TestController {
  constructor(private readonly webhook: WebhookService) {}

  // MVP-only: runs the full pipeline WITHOUT calling Kapso, returns the reply.
  @Post()
  @HttpCode(200)
  async run(@Body() body: TestRequest): Promise<{
    ok: boolean;
    bot_response: string;
    intent_detected: string;
    latency_ms: number;
  }> {
    const phone = body?.phone?.trim() || '+5491100000000';
    const reply = await this.webhook.process({
      phone,
      message: body?.message,
      audioUrl: body?.audioUrl,
    });
    return {
      ok: true,
      bot_response: reply.text,
      intent_detected: reply.intent,
      latency_ms: reply.latencyMs,
    };
  }
}
