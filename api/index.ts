import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express, { Request, Response } from 'express';
import { AppModule } from '../src/app.module';

const server = express();
let isBootstrapped = false;

async function bootstrap(): Promise<void> {
  if (isBootstrapped) return;
  const app = await NestFactory.create(AppModule, new ExpressAdapter(server));
  app.enableCors({
    origin: process.env.ALLOWED_ORIGINS?.split(',') ?? '*',
    credentials: true,
  });
  app.setGlobalPrefix('', { exclude: ['/'] });
  await app.init();
  isBootstrapped = true;
}

export default async (req: Request, res: Response): Promise<void> => {
  await bootstrap();
  server(req, res);
};
