import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { ValidationPipe, VersioningType } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import helmet from "helmet";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // SIGTERM/SIGINT run onModuleDestroy/onApplicationShutdown — BullMQ
  // stops taking jobs, finishes the ones in flight, closes Redis.
  // Without this a deploy kills a worker mid-job.
  app.enableShutdownHooks();

  // Security headers (helmet). CSP is tuned for a JSON API that also
  // serves Swagger UI in non-production (inline bootstrap script).
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:"],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
    }),
  );

  // Behind a reverse proxy (Module 7), trust exactly one hop so req.ip
  // is the real client and not the proxy. Only set when deployed that way.
  if (process.env.TRUST_PROXY) {
    app.set("trust proxy", 1);
  }

  // Set global prefix for all routes
  app.setGlobalPrefix("api");

  // Enable URI versioning
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: "1",
  });

  // Enable global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: false,
      },
      stopAtFirstError: false,
      disableErrorMessages: false,
    }),
  );

  // CORS: explicit origin list from configuration — never a wildcard on
  // an authenticated API. credentials stays true only because the list is
  // named; browsers refuse "*" + credentials by specification.
  const corsOrigins = (process.env.CORS_ORIGINS ?? "http://localhost:3000")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 86_400,
  });

  // Body size limit — refuse oversized payloads before parsing (API4)
  app.useBodyParser("json", { limit: "100kb" });
  app.useBodyParser("urlencoded", { limit: "100kb", extended: true });

  // Swagger setup
  const config = new DocumentBuilder()
    .setTitle("Addis Eats API")
    .setDescription(
      "Food delivery for Addis Ababa. Money is in santim; " +
      "phone numbers are TeleBirr format.",
    )
    .setVersion("1.0")
    .addTag("restaurants", "Kitchens that take orders")
    .addTag("dishes", "Items on a restaurant menu")
    .addTag("orders", "Customer orders and their status")
    .addTag("auth", "Authentication endpoints")
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);

  // Serve Swagger only in non-production environments
  if (process.env.NODE_ENV !== "production") {
    SwaggerModule.setup("docs", app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
  }

  // Export OpenAPI spec if requested
  if (process.env.EXPORT_OPENAPI) {
    const fs = require("fs");
    fs.writeFileSync("openapi.json", JSON.stringify(document, null, 2));
    await app.close();
    return;
  }

  const port = process.env.PORT ?? 3001;
  await app.listen(port);
  console.log(`Application is running on: http://localhost:${port}`);
}
bootstrap();
