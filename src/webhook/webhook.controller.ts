import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { KapsoPayload } from './dto/kapso-payload.dto';
import { StateService } from '../state/state.service';
import { WebhookService } from './webhook.service';

@Controller('api/webhook')
export class WebhookController {
  constructor(
    private readonly webhook: WebhookService,
    private readonly state: StateService,
  ) {}

  @Post()
  @HttpCode(200)
  async receive(
    @Body() payload: KapsoPayload,
    @Headers('x-kapso-signature') signature?: string,
  ): Promise<{ ok: boolean; skipped?: string }> {
    const rawBody = JSON.stringify(payload ?? {});
    if (!this.webhook.verifySignature(rawBody, signature)) {
      throw new UnauthorizedException('firma HMAC inválida');
    }

    const msg = payload?.message;
    const phone = msg?.from;
    if (!phone) return { ok: true, skipped: 'sin remitente' };

    if (this.state.isDuplicate(msg?.id)) {
      return { ok: true, skipped: 'duplicado' };
    }
    if (this.state.isRateLimited(phone)) {
      return { ok: true, skipped: 'rate limit' };
    }

    await this.webhook.dispatch({
      phone,
      message: msg?.text?.body,
      audioUrl: msg?.audio?.url,
      messageId: msg?.id,
    });
    return { ok: true };
  }
}
