import { describe, expect, it } from "vitest";
import { PERMISOS, ROLES, puedeAcceder } from "../../src/auth/permisos";

const RUTAS_PROTEGIDAS_CONTRATO = [
  // Autenticación y usuarios
  "POST /api/auth/logout",
  "GET /api/auth/me",
  "GET /api/users",
  "GET /api/users/:id",
  "POST /api/users",
  "PATCH /api/users/:id",
  "DELETE /api/users/:id",
  "GET /api/roles",

  // Catálogo
  "GET /api/hotels",
  "GET /api/hotels/:id",
  "POST /api/hotels",
  "PATCH /api/hotels/:id",
  "DELETE /api/hotels/:id",

  "GET /api/room-types",
  "GET /api/room-types/:id",
  "POST /api/room-types",
  "PATCH /api/room-types/:id",
  "DELETE /api/room-types/:id",

  "GET /api/rooms",
  "GET /api/rooms/:id",
  "POST /api/rooms",
  "PATCH /api/rooms/:id",
  "DELETE /api/rooms/:id",

  "GET /api/seasons",
  "GET /api/seasons/:id",
  "POST /api/seasons",
  "PATCH /api/seasons/:id",
  "DELETE /api/seasons/:id",

  "GET /api/rates",
  "GET /api/rates/:id",
  "POST /api/rates",
  "PATCH /api/rates/:id",
  "DELETE /api/rates/:id",

  "GET /api/services",
  "GET /api/services/:id",
  "POST /api/services",
  "PATCH /api/services/:id",
  "DELETE /api/services/:id",

  "GET /api/clients",
  "GET /api/clients/:id",
  "POST /api/clients",
  "PATCH /api/clients/:id",
  "DELETE /api/clients/:id",

  // Reservas, check-in/out y servicios
  "GET /api/reservations",
  "GET /api/reservations/quote",
  "GET /api/reservations/availability",
  "GET /api/reservations/:id",
  "POST /api/reservations",
  "PATCH /api/reservations/:id",
  "POST /api/reservations/:id/confirm",
  "POST /api/reservations/:id/cancel",
  "POST /api/reservations/:id/check-in",
  "POST /api/reservations/:id/check-out",
  "GET /api/checkins",
  "GET /api/checkouts",
  "GET /api/reservations/:id/services",
  "POST /api/reservations/:id/services",
  "DELETE /api/reservations/:id/services/:itemId",

  // Pagos
  "GET /api/payments",
  "GET /api/payments/:id",
  "POST /api/payments",
  "POST /api/payments/:id/void",

  // Tablero
  "GET /api/dashboard",
] as const;

describe("permisos", () => {
  it("define los roles admin y recepcion", () => {
    expect(ROLES).toEqual(["admin", "recepcion"]);
  });

  it("permite a admin crear hoteles y niega a recepcion", () => {
    expect(puedeAcceder(["admin"], "POST", "/api/hotels")).toBe(true);
    expect(puedeAcceder(["recepcion"], "POST", "/api/hotels")).toBe(false);
  });

  it("permite a recepcion consultar reservas y registrar check-in", () => {
    expect(puedeAcceder(["recepcion"], "GET", "/api/reservations")).toBe(true);
    expect(puedeAcceder(["recepcion"], "POST", "/api/reservations/:id/check-in")).toBe(true);
  });

  it("permite a admin y recepcion consultar el tablero del día", () => {
    expect(puedeAcceder(["admin"], "GET", "/api/dashboard")).toBe(true);
    expect(puedeAcceder(["recepcion"], "GET", "/api/dashboard")).toBe(true);
    expect(puedeAcceder(["invitado"], "GET", "/api/dashboard")).toBe(false);
  });

  it("permite a recepcion leer catalogo y gestionar clientes, pero no administrar usuarios ni catalogo", () => {
    expect(puedeAcceder(["recepcion"], "GET", "/api/hotels")).toBe(true);
    expect(puedeAcceder(["recepcion"], "GET", "/api/rooms")).toBe(true);
    expect(puedeAcceder(["recepcion"], "POST", "/api/clients")).toBe(true);

    expect(puedeAcceder(["recepcion"], "POST", "/api/rooms")).toBe(false);
    expect(puedeAcceder(["recepcion"], "GET", "/api/users")).toBe(false);
    expect(puedeAcceder(["recepcion"], "GET", "/api/roles")).toBe(false);
  });

  it("niega rutas desconocidas, metodos no declarados y usuarios sin rol valido", () => {
    expect(puedeAcceder(["admin"], "GET", "/api/desconocida")).toBe(false);
    expect(puedeAcceder(["admin"], "POST", "/api/register")).toBe(false);
    expect(puedeAcceder(["admin"], "GET", "/api/roles/public")).toBe(false);
    expect(puedeAcceder(["admin"], "DELETE", "/api/auth/me")).toBe(false);
    expect(puedeAcceder([], "GET", "/api/reservations")).toBe(false);
    expect(puedeAcceder(["invitado"], "GET", "/api/reservations")).toBe(false);
  });

  it("cubre todas las rutas protegidas de docs/api.md con al menos un rol valido", () => {
    for (const clave of RUTAS_PROTEGIDAS_CONTRATO) {
      const rolesPermitidos = PERMISOS[clave];
      expect(rolesPermitidos, `Falta la ruta ${clave} en PERMISOS`).toBeDefined();
      expect(rolesPermitidos.length, `La ruta ${clave} no tiene roles`).toBeGreaterThan(0);
      for (const rol of rolesPermitidos) {
        expect(ROLES).toContain(rol);
      }
    }

    for (const [clave, rolesPermitidos] of Object.entries(PERMISOS)) {
      expect(rolesPermitidos.length, `La ruta ${clave} debe tener al menos un rol`).toBeGreaterThan(0);
    }
  });
});
