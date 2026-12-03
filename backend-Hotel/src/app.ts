import cors from "cors";
import express, { Application } from "express";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env";
import { manejadorDeErrores, rutaNoEncontrada } from "./middleware/errores";
import { Routes } from "./routes/index";

/** Construye y configura la instancia de Express sin iniciar la escucha de red. */
export function createApp(): Application {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN }));
  app.use(express.json({ limit: "100kb" }));

  if (env.NODE_ENV !== "test") {
    app.use(morgan("dev"));
  }

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  const routeRegistry = new Routes();
  for (const moduleRoutes of Object.values(routeRegistry)) {
    moduleRoutes.routes(app);
  }

  app.use("/api", rutaNoEncontrada);
  app.use(manejadorDeErrores);

  return app;
}
