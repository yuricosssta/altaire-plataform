// src/main.ts
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { HttpExceptionFilter } from './shared/filters/http-exception.filter';
import { INestApplication, ValidationPipe } from '@nestjs/common';

type RequestHandler = (req: any, res: any) => unknown;

let cachedServer: RequestHandler | null = null;
let initPromise: Promise<RequestHandler> | null = null;

function configureApp(app: INestApplication): void {
  app.enableCors({
    origin: true,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
    allowedHeaders:
      'Origin, X-Requested-With, Content-Type, Accept, Authorization, x-org-id, x-organization-id, x-org-role, x-company-id',
    preflightContinue: false,
    optionsSuccessStatus: 204,
  });

  // --- ATIVA A VALIDAÇÃO DOS DTOs ---
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Remove campos que não estão no DTO (Segurança contra injeção de dados)
      forbidNonWhitelisted: true, // Retorna erro se o front mandar campo que não existe
      transform: true, // Transforma os dados automaticamente (ex: string '1' vira number 1 se o DTO pedir)
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());

  const config = new DocumentBuilder()
    .setTitle('Altaire API')
    .setDescription(
      'API do ecossistema Altaire — assistente de criação de conteúdo digital',
    )
    .setVersion('0.1.0')
    .build();
  const documentFactory = () => SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, documentFactory);
}

async function getServerlessHandler(): Promise<RequestHandler> {
  if (cachedServer) return cachedServer;
  if (!initPromise) {
    initPromise = (async () => {
      const app = await NestFactory.create(AppModule);
      configureApp(app);
      await app.init();
      const instance = app.getHttpAdapter().getInstance() as RequestHandler;
      cachedServer = instance;
      return instance;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export default async function handler(req: any, res: any) {
  const server = await getServerlessHandler();
  return server(req, res);
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  await app.listen(process.env.PORT || 3001);
}

if (!process.env.VERCEL) {
  void bootstrap();
}
