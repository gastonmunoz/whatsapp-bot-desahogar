import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { HealthController } from './health/health.controller';
import { WebhookController } from './webhook/webhook.controller';
import { TestController } from './test/test.controller';
import { WebhookService } from './webhook/webhook.service';
import { StateService } from './state/state.service';
import { IntentService } from './intent/intent.service';
import { LlmService } from './llm/llm.service';
import { AudioService } from './media/audio.service';
import { KapsoClient } from './kapso/kapso.client';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
  ],
  controllers: [HealthController, WebhookController, TestController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    WebhookService,
    StateService,
    IntentService,
    LlmService,
    AudioService,
    KapsoClient,
  ],
})
export class AppModule {}
