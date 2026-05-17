import { Injectable, Logger } from '@nestjs/common';
import OpenAI, { toFile } from 'openai';

@Injectable()
export class AudioService {
  private readonly logger = new Logger(AudioService.name);
  private readonly client: OpenAI | null;

  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;
    this.client = apiKey ? new OpenAI({ apiKey }) : null;
  }

  get enabled(): boolean {
    return this.client !== null;
  }

  // Downloads an audio note (e.g. a Kapso media URL) and returns its transcript.
  async transcribe(url: string): Promise<string | null> {
    if (!this.client) {
      this.logger.warn('OPENAI_API_KEY ausente: no se transcribe audio.');
      return null;
    }
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`descarga de audio HTTP ${res.status}`);
      const buffer = Buffer.from(await res.arrayBuffer());
      const file = await toFile(buffer, 'nota.ogg');
      const transcript = await this.client.audio.transcriptions.create({
        file,
        model: 'whisper-1',
        language: 'es',
      });
      return transcript.text?.trim() ?? null;
    } catch (err) {
      this.logger.error(`transcribe falló: ${String(err)}`);
      return null;
    }
  }
}
