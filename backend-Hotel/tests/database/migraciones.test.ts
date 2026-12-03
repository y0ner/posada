import { Model, ModelStatic, Sequelize } from "sequelize";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { crearMigrador } from "../../src/database/migrador";
import { Checkin } from "../../src/models/Checkin";
import { Checkout } from "../../src/models/Checkout";
import { Client } from "../../src/models/Client";
import { Hotel } from "../../src/models/Hotel";
import { Payment } from "../../src/models/Payment";
import { Rate } from "../../src/models/Rate";
import { Reservation } from "../../src/models/Reservation";
import { ReservationService } from "../../src/models/ReservationService";
import { Room } from "../../src/models/Room";
import { RoomType } from "../../src/models/RoomType";
import { Season } from "../../src/models/Season";
import { Service } from "../../src/models/Service";
import { setupAssociations } from "../../src/models/associations";
import { RefreshToken } from "../../src/models/authorization/RefreshToken";
import { Role } from "../../src/models/authorization/Role";
import { RoleUser } from "../../src/models/authorization/RoleUser";
import { User } from "../../src/models/authorization/User";

const MODELOS: ReadonlyArray<ModelStatic<Model>> = [
  Hotel,
  RoomType,
  Room,
  Season,
  Rate,
  Service,
  Client,
  User,
  Role,
  RoleUser,
  RefreshToken,
  Reservation,
  ReservationService,
  Payment,
  Checkin,
  Checkout,
] as unknown as ReadonlyArray<ModelStatic<Model>>;

describe("migraciones de base de datos", () => {
  let dbPrueba: Sequelize;

  beforeAll(() => {
    setupAssociations();
    dbPrueba = new Sequelize({
      dialect: "sqlite",
      storage: ":memory:",
      logging: false,
    });
  });

  afterAll(async () => {
    await dbPrueba.close();
  });

  it("aplica up() creando todas las tablas con las columnas de Model.getAttributes() y las borra con down()", async () => {
    const migrador = crearMigrador(dbPrueba, { logger: undefined });
    const queryInterface = dbPrueba.getQueryInterface();

    const pendientesAntes = await migrador.pending();
    expect(pendientesAntes.map((m) => m.name)).toEqual(["0001-esquema-inicial"]);

    const aplicadas = await migrador.up();
    expect(aplicadas.map((m) => m.name)).toEqual(["0001-esquema-inicial"]);
    expect(await migrador.pending()).toEqual([]);

    const tablasCreadas = await queryInterface.showAllTables();
    expect(tablasCreadas).toContain("SequelizeMeta");

    for (const Modelo of MODELOS) {
      const tabla = Modelo.getTableName() as string;
      expect(tablasCreadas, `Falta la tabla ${tabla}`).toContain(tabla);

      const columnasMigracion = Object.keys(await queryInterface.describeTable(tabla)).sort();
      const atributosModelo = Object.keys(Modelo.getAttributes()).sort();
      expect(columnasMigracion, `Columnas de ${tabla} no coinciden`).toEqual(atributosModelo);
    }

    const indicesRooms = (await queryInterface.showIndex("rooms")) as Array<{
      unique: boolean;
      fields: Array<{ attribute: string }>;
    }>;
    expect(
      indicesRooms.some(
        (idx) =>
          idx.unique &&
          idx.fields.map((f) => f.attribute).join(",") === "hotel_id,number",
      ),
    ).toBe(true);

    const indicesClients = (await queryInterface.showIndex("clients")) as Array<{
      unique: boolean;
      fields: Array<{ attribute: string }>;
    }>;
    expect(
      indicesClients.some(
        (idx) =>
          idx.unique &&
          idx.fields.map((f) => f.attribute).join(",") === "hotel_id,document",
      ),
    ).toBe(true);

    const revertidas = await migrador.down();
    expect(revertidas.map((m) => m.name)).toEqual(["0001-esquema-inicial"]);
    expect(await migrador.executed()).toEqual([]);

    const tablasDespues = await queryInterface.showAllTables();
    for (const Modelo of MODELOS) {
      const tabla = Modelo.getTableName() as string;
      expect(tablasDespues).not.toContain(tabla);
    }

    // Verifica que volver a subir tras down() funciona sin errores
    const reaplicadas = await migrador.up();
    expect(reaplicadas.map((m) => m.name)).toEqual(["0001-esquema-inicial"]);
  });
});
