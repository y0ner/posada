import dotenv from "dotenv";
import { z } from "zod";

if (process.env.NODE_ENV !== "test") {
  dotenv.config({ quiet: true });
}

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const envBoolean = (defaultValue: boolean) =>
  z.preprocess(
    emptyToUndefined,
    z
      .enum(["true", "false"])
      .default(defaultValue ? "true" : "false")
      .transform((value) => value === "true"),
  );

const envString = (defaultValue: string) =>
  z.preprocess(emptyToUndefined, z.string().default(defaultValue));

const envPort = (defaultValue: number) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(65535).default(defaultValue),
  );

const envSchema = z.object({
  NODE_ENV: z.preprocess(
    emptyToUndefined,
    z.enum(["development", "test", "production"]).default("development"),
  ),
  PORT: envPort(4000),
  DB_ENGINE: z.preprocess(
    emptyToUndefined,
    z.enum(["sqlite", "postgres", "mysql"]).default("sqlite"),
  ),
  DB_STORAGE: envString("./data/posada.sqlite"),
  DB_SYNC: envBoolean(false),
  DB_LOGGING: envBoolean(false),
  POSTGRES_HOST: envString("localhost"),
  POSTGRES_PORT: envPort(5432),
  POSTGRES_USER: envString("postgres"),
  POSTGRES_PASSWORD: z.string().default(""),
  POSTGRES_NAME: envString("posada"),
  MYSQL_HOST: envString("localhost"),
  MYSQL_PORT: envPort(3306),
  MYSQL_USER: envString("root"),
  MYSQL_PASSWORD: z.string().default(""),
  MYSQL_NAME: envString("posada"),
  JWT_SECRET: z.string().default(""),
  CORS_ORIGIN: z
    .preprocess(emptyToUndefined, z.string().default("http://localhost:4200"))
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    )
    .refine((origins) => origins.length > 0, {
      message: "Debe incluir al menos un origen permitido",
    }),
});

export type EnvConfig = z.infer<typeof envSchema>;

/** Valida y construye la configuración tipada a partir de las variables de entorno. */
export function parseEnv(source: NodeJS.ProcessEnv = process.env): EnvConfig {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Configuración de entorno inválida: ${details}`);
  }
  return result.data;
}

export const env: EnvConfig = parseEnv();

/** Verifica que el secreto JWT esté configurado con al menos 32 caracteres antes de iniciar el servidor. */
export function validarEntornoDeArranque(source: NodeJS.ProcessEnv = process.env): void {
  const parsed = parseEnv(source);
  if (parsed.JWT_SECRET.trim().length < 32) {
    throw new Error(
      "JWT_SECRET es obligatorio y debe tener al menos 32 caracteres. Genera uno con: openssl rand -hex 32",
    );
  }
}
