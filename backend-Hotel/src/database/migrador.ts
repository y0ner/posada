import path from "node:path";
import { QueryInterface, Sequelize } from "sequelize";
import { MigrationFn, SequelizeStorage, Umzug, UmzugOptions } from "umzug";

interface ModuloMigracion {
  up: MigrationFn<QueryInterface>;
  down?: MigrationFn<QueryInterface>;
}

/** Construye una instancia de Umzug configurada para las migraciones de Posada. */
export function crearMigrador(
  sequelize: Sequelize,
  opciones: { logger?: UmzugOptions["logger"] } = {},
): Umzug<QueryInterface> {
  const extension = path.extname(__filename) === ".ts" ? "ts" : "js";
  const logger =
    "logger" in opciones
      ? opciones.logger
      : process.env.NODE_ENV === "test"
        ? undefined
        : console;

  return new Umzug<QueryInterface>({
    migrations: {
      glob: [
        `migrations/*.${extension}`,
        {
          cwd: __dirname,
          ignore: ["*.d.ts", "*.map", "*.test.*"],
        },
      ],
      resolve: ({ name, path: migrationPath }) => {
        if (!migrationPath) {
          throw new Error(`No se encontró la ruta de la migración ${name}`);
        }
        const nombreLimpio = name.replace(/\.(ts|js)$/, "");
        const cargarModulo = async () =>
          (await import(migrationPath)) as ModuloMigracion;

        return {
          name: nombreLimpio,
          path: migrationPath,
          up: async (params) => (await cargarModulo()).up(params),
          down: async (params) => {
            const modulo = await cargarModulo();
            if (!modulo.down) {
              throw new Error(`La migración ${nombreLimpio} no define down()`);
            }
            return modulo.down(params);
          },
        };
      },
    },
    context: sequelize.getQueryInterface(),
    storage: new SequelizeStorage({ sequelize }),
    logger,
  });
}
