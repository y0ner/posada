import { Sequelize } from "sequelize";
import dotenv from "dotenv";

dotenv.config();



interface DatabaseConfig {

  dialect: string;

  host: string;

  username: string;

  password: string;

  database: string;

  port: number;

  dialectModule?: any;

  dialectOptions?: any;

}

const dbConfigurations: Record<string, DatabaseConfig> = {
  mysql: {
    dialect: "mysql",
    host: process.env.MYSQL_HOST || "localhost",
    username: process.env.MYSQL_USER || "root",
    password: process.env.MYSQL_PASSWORD || "",
    database: process.env.MYSQL_NAME || "test",
    port: parseInt(process.env.MYSQL_PORT || "3306"),
  },
  postgres: {
    dialect: "postgres",
    host: process.env.POSTGRES_HOST || "localhost",
    username: process.env.POSTGRES_USER || "postgres",
    password: process.env.POSTGRES_PASSWORD || "",
    database: process.env.POSTGRES_NAME || "test",
    port: parseInt(process.env.POSTGRES_PORT || "5432"),
  },
};

const selectedEngine = process.env.DB_ENGINE || "mysql";
const selectedConfig = dbConfigurations[selectedEngine];

if (!selectedConfig) {
  throw new Error(`Motor de base de datos no soportado: ${selectedEngine}`);
}

console.log(`🔌 Conectando a base de datos: ${selectedEngine.toUpperCase()}`);

export const sequelize = new Sequelize(
  selectedConfig.database,
  selectedConfig.username,
  selectedConfig.password,
  {
    host: selectedConfig.host,
    port: selectedConfig.port,
    dialect: selectedConfig.dialect as any,
    dialectModule: selectedConfig.dialectModule,
    dialectOptions: selectedConfig.dialectOptions,
    logging: process.env.NODE_ENV === "development" ? console.log : false,
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
  }
);

export const getDatabaseInfo = () => {
  return {
    engine: selectedEngine,
    config: selectedConfig,
    connectionString: `${selectedConfig.dialect}://${selectedConfig.username}@${selectedConfig.host}:${selectedConfig.port}/${selectedConfig.database}`,
  };
};

export const testConnection = async (): Promise<boolean> => {
  try {
    await sequelize.authenticate();
    console.log(`✅ Conexión exitosa a ${selectedEngine.toUpperCase()}`);
    return true;
  } catch (error) {
    console.error(`❌ Error de conexión a ${selectedEngine.toUpperCase()}:`, error);
    return false;
  }
};

export const syncDatabase = async () => {
  try {
    // Limpiar valores inválidos en ENUM columns antes de sincronizar
    try {
      // Actualizar valores antiguos con guiones a nuevos con guiones bajos
      await sequelize.query(`
        UPDATE reservations 
        SET status = CASE 
          WHEN status = 'CHECKED-IN' THEN 'CHECKED_IN'
          WHEN status = 'CHECKED-OUT' THEN 'CHECKED_OUT'
          ELSE status
        END
        WHERE status IN ('CHECKED-IN', 'CHECKED-OUT')
      `);
    } catch (err) {
      console.warn("⚠️  No se pudo migrar valores en reservations.status (tabla podría no existir aún)");
    }

    // Sincronizar con alter: true para actualizar columnas existentes
    await sequelize.sync({ alter: true });
    console.log("✅ Base de datos sincronizada.");
  } catch (error) {
    console.error("❌ Error al sincronizar la base de datos:", error);
  }
};
