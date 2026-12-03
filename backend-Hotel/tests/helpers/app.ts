import { Application } from "express";
import { createApp } from "../../src/app";
import { initDatabase } from "../../src/database/init";

/** Inicializa una base de datos limpia en memoria y devuelve la app de Express lista para supertest. */
export async function prepararApp(): Promise<Application> {
  await initDatabase({ force: true });
  return createApp();
}
