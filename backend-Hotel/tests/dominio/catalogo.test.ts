import { describe, expect, it } from "vitest";
import {
  buscarSolape,
  clientCreateSchema,
  clientListQuerySchema,
  clientUpdateSchema,
  decimalANumero,
  hotelCreateSchema,
  hotelUpdateSchema,
  rateCreateSchema,
  rateUpdateSchema,
  roomCreateSchema,
  roomListQuerySchema,
  roomTypeCreateSchema,
  roomTypeUpdateSchema,
  roomUpdateSchema,
  seasonCreateSchema,
  seasonListQuerySchema,
  seasonUpdateSchema,
  serviceCreateSchema,
  serviceUpdateSchema,
  temporadasSeSolapan,
} from "../../src/domain/catalogo";

describe("temporadasSeSolapan", () => {
  it("detecta solape cuando comparten exactamente un mismo día en el borde", () => {
    expect(
      temporadasSeSolapan(
        { start_date: "2026-07-01", end_date: "2026-07-10" },
        { start_date: "2026-07-10", end_date: "2026-07-20" },
      ),
    ).toBe(true);
  });

  it("detecta solape cuando una temporada de un día cae dentro de otra", () => {
    expect(
      temporadasSeSolapan(
        { start_date: "2026-05-01", end_date: "2026-05-01" },
        { start_date: "2026-05-01", end_date: "2026-05-05" },
      ),
    ).toBe(true);
  });

  it("detecta solape cuando una temporada está contenida dentro de otra", () => {
    expect(
      temporadasSeSolapan(
        { start_date: "2026-12-01", end_date: "2026-12-31" },
        { start_date: "2026-12-15", end_date: "2026-12-20" },
      ),
    ).toBe(true);
  });

  it("no reporta solape para rangos contiguos (día siguiente)", () => {
    expect(
      temporadasSeSolapan(
        { start_date: "2026-07-01", end_date: "2026-07-10" },
        { start_date: "2026-07-11", end_date: "2026-07-20" },
      ),
    ).toBe(false);

    expect(
      temporadasSeSolapan(
        { start_date: "2026-07-11", end_date: "2026-07-20" },
        { start_date: "2026-07-01", end_date: "2026-07-10" },
      ),
    ).toBe(false);
  });
});

describe("buscarSolape", () => {
  const existentes = [
    { id: 1, name: "Media", start_date: "2026-06-01", end_date: "2026-06-15", status: "ACTIVE" as const },
    { id: 2, name: "Inactiva", start_date: "2026-07-01", end_date: "2026-07-15", status: "INACTIVE" as const },
    { id: 3, name: "Alta", start_date: "2026-08-01", end_date: "2026-08-20", status: "ACTIVE" as const },
  ];

  it("encuentra la temporada activa que se solapa e ignora las inactivas", () => {
    const conflicto = buscarSolape(
      { start_date: "2026-06-15", end_date: "2026-07-10" },
      existentes,
    );
    expect(conflicto?.id).toBe(1);

    const sinConflictoConInactiva = buscarSolape(
      { start_date: "2026-07-01", end_date: "2026-07-15" },
      existentes,
    );
    expect(sinConflictoConInactiva).toBeUndefined();
  });

  it("excluye el propio id al editar y sí detecta solape con otra temporada", () => {
    expect(
      buscarSolape(
        { start_date: "2026-06-05", end_date: "2026-06-25" },
        existentes,
        1,
      ),
    ).toBeUndefined();

    const conflictoTercera = buscarSolape(
      { start_date: "2026-06-05", end_date: "2026-08-01" },
      existentes,
      1,
    );
    expect(conflictoTercera?.id).toBe(3);
  });
});

describe("decimalANumero", () => {
  it("convierte cadenas decimales y números conservando valores nulos", () => {
    expect(decimalANumero("185000.50")).toBe(185000.5);
    expect(decimalANumero("1.2500")).toBe(1.25);
    expect(decimalANumero(42)).toBe(42);
    expect(decimalANumero(null)).toBeNull();
    expect(decimalANumero(undefined)).toBeUndefined();
  });
});

describe("esquemas zod del catálogo", () => {
  describe("Hotel", () => {
    const baseHotel = {
      name: "Posada del Mar",
      address: "Calle 1 # 2-34",
      city: "Riohacha",
      country: "Colombia",
      stars: 4,
    };

    it("acepta un hotel válido y actualizaciones parciales", () => {
      expect(hotelCreateSchema.safeParse(baseHotel).success).toBe(true);
      expect(hotelUpdateSchema.safeParse({ city: "Santa Marta" }).success).toBe(true);
    });

    it("rechaza stars fuera de 1-5 o no enteras", () => {
      expect(hotelCreateSchema.safeParse({ ...baseHotel, stars: 6 }).success).toBe(false);
      expect(hotelCreateSchema.safeParse({ ...baseHotel, stars: 0 }).success).toBe(false);
      expect(hotelCreateSchema.safeParse({ ...baseHotel, stars: 3.5 }).success).toBe(false);
      expect(hotelCreateSchema.safeParse({ ...baseHotel, stars: "" }).success).toBe(false);
    });
  });

  describe("RoomType y Room", () => {
    it("rechaza max_people 0 y capacity 0", () => {
      expect(
        roomTypeCreateSchema.safeParse({
          name: "Suite",
          max_people: 0,
          includes_breakfast: true,
        }).success,
      ).toBe(false);

      expect(
        roomCreateSchema.safeParse({
          number: 101,
          floor: 1,
          capacity: 0,
          base_price: 120000,
          roomtype_id: 1,
        }).success,
      ).toBe(false);
    });

    it("rechaza precios base negativos y acepta 0", () => {
      const baseRoom = {
        number: 101,
        floor: 1,
        capacity: 2,
        base_price: 0,
        roomtype_id: 1,
      };
      expect(roomCreateSchema.safeParse(baseRoom).success).toBe(true);
      expect(
        roomCreateSchema.safeParse({ ...baseRoom, base_price: -1 }).success,
      ).toBe(false);
    });

    it("permite actualización parcial sin inyectar valores por defecto", () => {
      const rtPatch = roomTypeUpdateSchema.parse({ name: "Doble" });
      expect(rtPatch).toEqual({ name: "Doble" });

      const roomPatch = roomUpdateSchema.parse({ base_price: 200000 });
      expect(roomPatch).toEqual({ base_price: 200000 });
    });
  });

  describe("Season", () => {
    const baseSeason = {
      name: "Temporada Alta",
      start_date: "2026-12-15",
      end_date: "2026-12-31",
      price_multiplier: 1.35,
    };

    it("acepta fechas iguales o ascendentes y rechaza fechas invertidas o inválidas", () => {
      expect(seasonCreateSchema.safeParse(baseSeason).success).toBe(true);
      expect(
        seasonCreateSchema.safeParse({
          ...baseSeason,
          start_date: "2026-12-20",
          end_date: "2026-12-20",
        }).success,
      ).toBe(true);

      expect(
        seasonCreateSchema.safeParse({
          ...baseSeason,
          start_date: "2026-12-20",
          end_date: "2026-12-10",
        }).success,
      ).toBe(false);

      expect(
        seasonUpdateSchema.safeParse({
          start_date: "2026-12-20",
          end_date: "2026-12-10",
        }).success,
      ).toBe(false);

      expect(
        seasonCreateSchema.safeParse({
          ...baseSeason,
          start_date: "2026-02-30",
        }).success,
      ).toBe(false);
    });

    it("rechaza price_multiplier menor o igual a 0", () => {
      expect(
        seasonCreateSchema.safeParse({ ...baseSeason, price_multiplier: 0 }).success,
      ).toBe(false);
      expect(
        seasonCreateSchema.safeParse({ ...baseSeason, price_multiplier: -0.5 }).success,
      ).toBe(false);
    });
  });

  describe("Rate y Service", () => {
    it("aplica COP por defecto en Rate al crear y no pisa campos en PATCH", () => {
      const creada = rateCreateSchema.parse({
        amount: 250000,
        season_id: 1,
        roomtype_id: 2,
      });
      expect(creada.currency).toBe("COP");
      expect(creada.refundable).toBe(false);

      const patch = rateUpdateSchema.parse({ amount: 300000 });
      expect(patch).toEqual({ amount: 300000 });
    });

    it("rechaza montos negativos en Rate y Service", () => {
      expect(
        rateCreateSchema.safeParse({
          amount: -100,
          season_id: 1,
          roomtype_id: 1,
        }).success,
      ).toBe(false);

      expect(
        serviceCreateSchema.safeParse({
          name: "Desayuno",
          price: -5,
        }).success,
      ).toBe(false);

      expect(
        serviceUpdateSchema.safeParse({ price: 15000 }).success,
      ).toBe(true);
    });
  });

  describe("Client", () => {
    const baseClient = {
      first_name: "Ana",
      last_name: "Pérez",
      document: "12345678",
    };

    it("acepta cliente sin correo o con correo válido, y rechaza correo inválido", () => {
      expect(clientCreateSchema.safeParse(baseClient).success).toBe(true);
      expect(
        clientCreateSchema.safeParse({ ...baseClient, email: null }).success,
      ).toBe(true);
      expect(
        clientCreateSchema.safeParse({ ...baseClient, email: "ana@ejemplo.com" })
          .success,
      ).toBe(true);

      expect(
        clientCreateSchema.safeParse({ ...baseClient, email: "no-es-correo" })
          .success,
      ).toBe(false);
      expect(
        clientUpdateSchema.safeParse({ email: "" }).success,
      ).toBe(false);
    });
  });

  describe("Filtros de consulta", () => {
    it("maneja filtros opcionales vacíos y valida rangos de fechas", () => {
      expect(
        roomListQuerySchema.parse({ status: "", roomtype_id: "" }),
      ).toEqual({ status: undefined, roomtype_id: undefined });

      expect(
        clientListQuerySchema.parse({ q: "  Ana  " }),
      ).toEqual({ q: "Ana" });

      expect(
        seasonListQuerySchema.safeParse({
          from: "2026-07-20",
          to: "2026-07-10",
        }).success,
      ).toBe(false);
    });
  });
});
