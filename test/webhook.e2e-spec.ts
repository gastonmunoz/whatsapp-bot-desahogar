import { createHmac } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

const WEBHOOK_SECRET = 'test-secret';
process.env.KAPSO_WEBHOOK_SECRET = WEBHOOK_SECRET;

import { AppModule } from '../src/app.module';

function sign(payload: unknown): string {
  return createHmac('sha256', WEBHOOK_SECRET)
    .update(JSON.stringify(payload))
    .digest('hex');
}

describe('DesahogAR bot (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('health endpoint responde ok: true', async () => {
    const res = await request(app.getHttpServer()).get('/').expect(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.slug).toBe('desahogar');
  });

  it('webhook devuelve 200 con payload válido y firma correcta', async () => {
    const payload = {
      event: 'message.received',
      message: {
        id: 'msg-001',
        from: '+5491155550001',
        type: 'text',
        text: { body: 'hola' },
      },
    };
    const res = await request(app.getHttpServer())
      .post('/api/webhook')
      .set('x-kapso-signature', sign(payload))
      .send(payload)
      .expect(200);
    expect(res.body.ok).toBe(true);
  });

  it('webhook devuelve 401 con firma HMAC inválida', async () => {
    const payload = {
      event: 'message.received',
      message: { id: 'msg-002', from: '+5491155550002', type: 'text', text: { body: 'hola' } },
    };
    await request(app.getHttpServer())
      .post('/api/webhook')
      .set('x-kapso-signature', 'firma-invalida')
      .send(payload)
      .expect(401);
  });

  it('/api/test devuelve bot_response no vacío', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/test')
      .send({ phone: '+5491155550003', message: 'hoy tuve un día horrible, me angustia todo' })
      .expect(200);
    expect(res.body.ok).toBe(true);
    expect(typeof res.body.bot_response).toBe('string');
    expect(res.body.bot_response.length).toBeGreaterThan(0);
    expect(res.body.intent_detected).toBeDefined();
  });

  it('/api/test deriva a la Línea 135 ante una señal de crisis', async () => {
    // First message onboards the phone, the second exercises the crisis path.
    await request(app.getHttpServer())
      .post('/api/test')
      .send({ phone: '+5491155550004', message: 'hola' });
    const res = await request(app.getHttpServer())
      .post('/api/test')
      .send({ phone: '+5491155550004', message: 'no quiero vivir mas' })
      .expect(200);
    expect(res.body.intent_detected).toBe('crisis');
    expect(res.body.bot_response).toContain('135');
  });
});
