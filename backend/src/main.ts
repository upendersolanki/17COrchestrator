import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import * as express from 'express';
import * as path from 'path';
import compression from 'compression';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log', 'debug', 'verbose'],
    bodyParser: false, // Disable default body parser
  });

  const configService = app.get(ConfigService);

  // Configure body parser with larger payload limit for image uploads (10MB)
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Compression for better performance
  app.use(compression());

  // Security - configure helmet to allow loading images from same origin
  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }));

  // CORS
  const corsOrigins = configService.get<string[]>('cors.origins');
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Global prefix
  app.setGlobalPrefix('api');

  // Swagger API documentation
  if (configService.get('node_env') !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('Form 17C Election Monitoring API')
      .setDescription('API documentation for Form 17C election monitoring system')
      .setVersion('1.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);

    logger.log(`📚 API Documentation available at http://localhost:${configService.get('port')}/api/docs`);
  }

  // Serve static files from uploads directory (local development only)
  // IMPORTANT: Register this AFTER all routes are configured
  const storageMode = configService.get<string>('storage.mode');
  if (storageMode === 'local') {
    const uploadsPath = path.join(process.cwd(), 'uploads');
    // Use the underlying Express instance
    const expressApp = app.getHttpAdapter().getInstance();
    expressApp.use('/uploads', express.static(uploadsPath));
    logger.log(`📁 Serving static files from: ${uploadsPath}`);
  }

  const port = configService.get<number>('port') || 3000;
  await app.listen(port);

  logger.log(`🚀 Application is running on: http://localhost:${port}`);
  logger.log(`🌍 Environment: ${configService.get('node_env')}`);
  logger.log(`📦 Base URL: ${configService.get('base_url')}`);
}

bootstrap();
