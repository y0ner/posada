import { sequelize } from "../database/db";
import { crearMigrador } from "../database/migrador";

async function ejecutar(): Promise<void> {
  const comando = process.argv.slice(2).includes("down") ? "down" : "up";

  try {
    await sequelize.authenticate();
    const migrador = crearMigrador(sequelize);

    if (comando === "down") {
      const revertidas = await migrador.down();
      if (revertidas.length === 0) {
        console.log("No hay migraciones aplicadas para revertir.");
      } else {
        console.log(
          `Migración revertida: ${revertidas.map((m) => m.name).join(", ")}`,
        );
      }
    } else {
      const aplicadas = await migrador.up();
      if (aplicadas.length === 0) {
        console.log("La base de datos ya está al día.");
      } else {
        console.log(
          `Migraciones aplicadas: ${aplicadas.map((m) => m.name).join(", ")}`,
        );
      }
    }
  } catch (error) {
    const detalle = error instanceof Error ? error.message : String(error);
    console.error(`Error al ejecutar migraciones (${comando}): ${detalle}`);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

void ejecutar();
