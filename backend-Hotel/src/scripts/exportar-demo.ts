import fs from "node:fs";
import path from "node:path";
import { construirDemo, validarConsistenciaDemo } from "../database/semilla/demo";

function ejecutar(): void {
  const demo = construirDemo();
  validarConsistenciaDemo(demo);

  const destino = path.resolve(
    __dirname,
    "../../../frontend-Hotel/src/app/demo/semilla.json",
  );
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, `${JSON.stringify(demo, null, 2)}\n`, "utf8");

  console.log(`Archivo demo exportado en ${destino}`);
}

ejecutar();
