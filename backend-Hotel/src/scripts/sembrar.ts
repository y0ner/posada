import { sequelize } from "../database/db";
import { sembrarBase } from "../database/semilla/base";
import { sembrarDemo } from "../database/semilla/demo";
import { setupAssociations } from "../models/associations";

async function ejecutar(): Promise<void> {
  try {
    await sequelize.authenticate();
    setupAssociations();

    const base = await sembrarBase();
    console.log(
      `Semilla base lista: hotel "${base.hotel.name}", administrador ${base.admin.email}.`,
    );

    if (process.env.SEED_DEMO === "true") {
      const demo = await sembrarDemo();
      console.log(
        `Semilla demo lista: ${demo.tables.hotels[0].name} (${demo.tables.rooms.length} habitaciones, ${demo.tables.reservations.length} reservas).`,
      );
    }
  } catch (error) {
    const detalle = error instanceof Error ? error.message : String(error);
    console.error(`Error al ejecutar la semilla: ${detalle}`);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

void ejecutar();
