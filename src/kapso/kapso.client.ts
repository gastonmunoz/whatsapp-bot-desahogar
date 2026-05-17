import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class KapsoClient {
  private readonly logger = new Logger(KapsoClient.name);
  private readonly apiKey = process.env.KAPSO_API_KEY ?? '';
  private readonly baseUrl = process.env.KAPSO_BASE_URL ?? 'https://api.kapso.ai';

  get configured(): boolean {
    return this.apiKey.length > 0;
  }

  async sendText(phone: string, text: string): Promise<boolean> {
    if (!this.configured) {
      this.logger.warn(`KAPSO_API_KEY ausente: no se envía mensaje a ${phone}.`);
      return false;
    }
    try {
      const res = await fetch(`${this.baseUrl}/v1/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({ to: phone, type: 'text', text: { body: text } }),
      });
      if (!res.ok) {
        this.logger.error(`Kapso respondió HTTP ${res.status}`);
        return false;
      }
      return true;
    } catch (err) {
      this.logger.error(`sendText falló: ${String(err)}`);
      return false;
    }
  }
}
