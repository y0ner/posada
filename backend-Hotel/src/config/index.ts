import dotenv from "dotenv";
import express, { Application } from "express";
import morgan from "morgan";
import { testConnection, syncDatabase } from "../database/db";
import { Routes } from "../routes/index";
import { setupAssociations } from "../models/associations";

var cors = require("cors");

dotenv.config();

export class App {
  public app: Application;
  public routePrv: Routes = new Routes();

  constructor(private port?: number | string) {
    this.app = express();
    this.settings();
    this.middlewares();
    this.routes();
  }

  private settings(): void {
    this.app.set('port', this.port || process.env.PORT || 4000);
  }

  private middlewares(): void {
    this.app.use(morgan('dev'));
    this.app.use(cors());
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: false }));
  }

  // Registra todos los módulos de rutas declarados en routes/index.ts
  private routes(): void {
    for (const modulo of Object.values(this.routePrv)) {
      modulo.routes(this.app);
    }
  }

  private async dbConnection(): Promise<void> {
    try {
      const isConnected = await testConnection();
      if (!isConnected) {
        throw new Error(`No se pudo conectar a la base de datos.`);
      }
      // 1. Definir las asociaciones PRIMERO
      setupAssociations();
      // 2. Sincronizar la base de datos DESPUÉS
      await syncDatabase();
    } catch (error) {
      console.error("❌ Error al conectar con la base de datos:", error);
      process.exit(1);
    }
  }

  async listen() {
    await this.dbConnection(); // Asegura que la BD esté lista ANTES de iniciar el servidor.
    this.app.listen(this.app.get('port'), () => {
      console.log(`🚀 Servidor ejecutándose en puerto ${this.app.get('port')}`);
    });
  }
}
