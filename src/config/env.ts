import type { KafkaConfig, SASLOptions } from '@nestjs/microservices/external/kafka.interface';

const isProduction = process.env.NODE_ENV === 'production';

// In production a missing value is a deploy mistake, so fail at startup.
// In development, fall back to the local docker-compose setup.
function readEnv(name: string, devDefault: string): string {
  const value = process.env[name]?.trim();
  if (value) return value;
  if (isProduction) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return devDefault;
}

function readList(name: string, devDefault: string): string[] {
  return readEnv(name, devDefault)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

// FRONTEND_URL can hold several origins, comma separated:
// FRONTEND_URL=https://app.example.com,https://www.example.com
export function corsOrigins(): string[] {
  return readList('FRONTEND_URL', 'http://localhost:3000');
}

// KAFKA_BROKERS:        comma separated, e.g. broker-1:9092,broker-2:9092
// KAFKA_SSL:            "true" for hosted Kafka
// KAFKA_SASL_MECHANISM: plain | scram-sha-256 | scram-sha-512 (leave unset for no auth)
// KAFKA_USERNAME / KAFKA_PASSWORD: credentials from your Kafka provider
export function kafkaClientConfig(clientId?: string): KafkaConfig {
  const config: KafkaConfig = {
    brokers: readList('KAFKA_BROKERS', 'localhost:9092'),
    ...(clientId ? { clientId } : {}),
  };

  if (process.env.KAFKA_SSL === 'true') {
    config.ssl = true;
  }

  const mechanism = process.env.KAFKA_SASL_MECHANISM?.trim().toLowerCase();
  if (mechanism) {
    if (!['plain', 'scram-sha-256', 'scram-sha-512'].includes(mechanism)) {
      throw new Error(`Unsupported KAFKA_SASL_MECHANISM: ${mechanism}`);
    }
    const username = process.env.KAFKA_USERNAME;
    const password = process.env.KAFKA_PASSWORD;
    if (!username || !password) {
      throw new Error('KAFKA_USERNAME and KAFKA_PASSWORD are required when KAFKA_SASL_MECHANISM is set');
    }
    config.sasl = { mechanism, username, password } as SASLOptions;
  }

  return config;
}

// Behind a proxy or load balancer (Render, Railway, Fly, nginx...), every request
// looks like it comes from the proxy. TRUST_PROXY tells Express to read the real
// client IP from X-Forwarded-For, which the rate limiter needs.
// Set it to the number of proxies in front of the app (usually 1). Leave it unset
// when clients connect directly, or they could fake their IP.
export function trustProxy(): number | undefined {
  const value = process.env.TRUST_PROXY?.trim();
  if (!value) return undefined;
  const hops = Number(value);
  if (!Number.isInteger(hops) || hops < 0) {
    throw new Error(`TRUST_PROXY must be a whole number of proxies, got: ${value}`);
  }
  return hops;
}

// Bug report email notifications, sent over SMTP (Gmail, Resend, SendGrid, Mailgun...).
// Optional: if SMTP_HOST or BUG_REPORT_NOTIFY_EMAIL is unset, no email is sent.
// SMTP_HOST / SMTP_PORT:   your provider's SMTP server, e.g. smtp.gmail.com / 465
// SMTP_SECURE:             "true" for port 465, leave unset for 587 (STARTTLS)
// SMTP_USER / SMTP_PASS:   SMTP credentials (for Gmail, use an app password)
// MAIL_FROM:               sender address, defaults to SMTP_USER
// BUG_REPORT_NOTIFY_EMAIL: where notifications go, comma separated for several
export type MailConfig = {
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  pass?: string;
  from: string;
  to: string[];
};

export function bugReportMailConfig(): MailConfig | null {
  const host = process.env.SMTP_HOST?.trim();
  const to = (process.env.BUG_REPORT_NOTIFY_EMAIL ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (!host || !to.length) return null;

  const secure = process.env.SMTP_SECURE === 'true';
  const portValue = process.env.SMTP_PORT?.trim();
  const port = portValue ? Number(portValue) : secure ? 465 : 587;
  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`SMTP_PORT must be a port number, got: ${portValue}`);
  }

  const user = process.env.SMTP_USER?.trim() || undefined;
  const pass = process.env.SMTP_PASS || undefined;
  const from = process.env.MAIL_FROM?.trim() || user;
  if (!from) {
    throw new Error('MAIL_FROM or SMTP_USER is required when SMTP_HOST is set');
  }

  return { host, port, secure, user, pass, from, to };
}
