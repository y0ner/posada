import { createApp } from "./app";
import { env, validarEntornoDeArranque } from "./config/env";
import { initDatabase } from "./database/init";

async function startServer(): Promise<void> {
  try {
    validarEntornoDeArranque();
    await initDatabase();
    const app = createApp();
    const server = app.listen(env.PORT, () => {
      console.log(`Servidor Posada escuchando en el puerto ${env.PORT} (${env.NODE_ENV})`);
    });
    server.on("error", (listenError) => {
      console.error(`No se pudo iniciar el servidor en el puerto ${env.PORT}: ${listenError.message}`);
      process.exit(1);
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`No se pudo iniciar el servidor: ${detail}`);
    process.exit(1);
  }
}

void startServer();
