import fs from "node:fs";
import path from "node:path";
import { Sequelize } from "sequelize";
import { env } from "../config/env";

function createSequelize(): Sequelize {
  const logging = env.DB_LOGGING ? console.log : false;

  if (env.DB_ENGINE === "sqlite") {
    if (env.DB_STORAGE !== ":memory:" && !env.DB_STORAGE.startsWith("file::memory:")) {
      const storageDir = path.dirname(path.resolve(env.DB_STORAGE));
      fs.mkdirSync(storageDir, { recursive: true });
    }
    return new Sequelize({
      dialect: "sqlite",
      storage: env.DB_STORAGE,
      logging,
    });
  }

  if (env.DB_ENGINE === "postgres") {
    return new Sequelize(env.POSTGRES_NAME, env.POSTGRES_USER, env.POSTGRES_PASSWORD, {
      host: env.POSTGRES_HOST,
      port: env.POSTGRES_PORT,
      dialect: "postgres",
      logging,
      pool: {
        max: 5,
        min: 0,
        acquire: 30000,
        idle: 10000,
      },
    });
  }

  return new Sequelize(env.MYSQL_NAME, env.MYSQL_USER, env.MYSQL_PASSWORD, {
    host: env.MYSQL_HOST,
    port: env.MYSQL_PORT,
    dialect: "mysql",
    logging,
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
  });
}

export const sequelize = createSequelize();
