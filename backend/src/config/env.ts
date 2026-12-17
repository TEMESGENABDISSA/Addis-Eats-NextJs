import { config as loadDotenv } from "dotenv";
import * as Joi from "joi";

// Single validated source of environment configuration. Imported by
// main.ts and every module that needs a value at wiring time, so a bad
// or missing variable fails at boot — before a single request arrives —
// rather than at 2 a.m. on the first customer call.
//
// ConfigService keeps working alongside this: dotenv populates
// process.env here, and ConfigModule.forRoot() reads the same file.
// Nothing else in src/ may read process.env directly.
loadDotenv();

const schema = Joi.object({
  NODE_ENV: Joi.string()
    .valid("development", "test", "production")
    .default("development"),
  PORT: Joi.number().port().default(3001),
  LOG_LEVEL: Joi.string().default("info"),

  // Reverse proxy: set to a hop count (e.g. "1") only when deployed
  // behind one. Empty/unset means trust nothing.
  TRUST_PROXY: Joi.string().allow("").optional(),

  // Comma-separated browser origins. Never "*" on an authenticated API.
  CORS_ORIGINS: Joi.string().default("http://localhost:3000"),
  // WebSocket origin — separate from CORS; defaults to first CORS origin.
  WEB_ORIGIN: Joi.string().uri().allow("").optional(),

  UPLOAD_DIR: Joi.string().default("uploads"),
  APP_URL: Joi.string().uri().default("http://localhost:3000"),

  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),

  REDIS_URL: Joi.string().uri().default("redis://localhost:6379"),

  AI_PROVIDER: Joi.string().valid("fake", "openai").default("fake"),
  OPENAI_API_KEY: Joi.string().allow("").optional(),
  OPENAI_MODEL: Joi.string().default("gpt-4o-mini"),

  MAIL_FROM: Joi.string().default("Addis Eats <orders@mail.addiseats.et>"),
  SMTP_HOST: Joi.string().allow("").optional(),
  SMTP_PORT: Joi.number().port().default(587),
  SMTP_USER: Joi.string().allow("").optional(),
  SMTP_PASS: Joi.string().allow("").optional(),

  // Set to any value to write openapi.json at boot and exit.
  EXPORT_OPENAPI: Joi.string().allow("").optional(),
})
  // Unknown keys pass through untouched — the schema validates what the
  // app reads, it does not police the whole environment.
  .unknown(true);

const { error, value } = schema.validate(process.env);
if (error) {
  throw new Error(
    `Invalid environment configuration: ${error.message}. ` +
      "See .env.example.",
  );
}

export interface Env {
  NODE_ENV: "development" | "test" | "production";
  PORT: number;
  LOG_LEVEL: string;
  TRUST_PROXY?: string;
  CORS_ORIGINS: string;
  WEB_ORIGIN?: string;
  UPLOAD_DIR: string;
  APP_URL: string;
  JWT_ACCESS_SECRET: string;
  JWT_REFRESH_SECRET: string;
  REDIS_URL: string;
  AI_PROVIDER: "fake" | "openai";
  OPENAI_API_KEY?: string;
  OPENAI_MODEL: string;
  MAIL_FROM: string;
  SMTP_HOST?: string;
  SMTP_PORT: number;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  EXPORT_OPENAPI?: string;
}

export const env = value as Env;
