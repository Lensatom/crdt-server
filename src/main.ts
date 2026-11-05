import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { corsOrigins, kafkaClientConfig } from './config/env';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.KAFKA,
    options: {
      client: kafkaClientConfig(),
      consumer: {
        groupId: 'crdt-consumer',
      },
    },
  });

  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());

  await app.startAllMicroservices();

  app.enableCors({
    origin: corsOrigins(),
  });
  await app.listen(process.env.PORT ?? 4000);
}
bootstrap();
