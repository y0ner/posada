import { env } from "../config/env";
import { setupAssociations } from "../models/associations";
import { sequelize } from "./db";

let associationsConfigured = false;

export interface InitDatabaseOptions {
  force?: boolean;
}

/** Verifica la conexión, registra las asociaciones una sola vez y sincroniza tablas si aplica. */
export async function initDatabase(opciones: InitDatabaseOptions = {}): Promise<void> {
  await sequelize.authenticate();

  if (!associationsConfigured) {
    setupAssociations();
    associationsConfigured = true;
  }

  const force = Boolean(opciones.force);
  if (env.DB_SYNC || force) {
    await sequelize.sync({ force });
  }
}
