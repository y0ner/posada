import { Application } from "express";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { PERMISOS } from "../../src/auth/permisos";
import { sequelize } from "../../src/database/db";
import { authMiddleware } from "../../src/middleware/auth";
import { prepararApp } from "../helpers/app";

interface RouterLayer {
  path?: string;
  route?: {
    path: string;
    methods: Record<string, boolean>;
    stack?: Array<{ handle?: unknown }>;
  };
  handle?: {
    stack?: RouterLayer[];
  };
}

interface RutaRegistrada {
  clave: string;
  usaAuthMiddleware: boolean;
}

const RUTAS_LIBRES = new Set([
  "POST /api/auth/login",
  "POST /api/auth/refresh",
  "GET /api/health",
]);

function recolectarRutas(app: Application): RutaRegistrada[] {
  const expressApp = app as unknown as {
    router?: { stack?: RouterLayer[] };
    _router?: { stack?: RouterLayer[] };
  };
  const rootStack = expressApp.router?.stack ?? expressApp._router?.stack ?? [];
  const rutas: RutaRegistrada[] = [];

  const recorrer = (stack: RouterLayer[], base: string): void => {
    for (const layer of stack) {
      if (layer.route) {
        const usaAuthMiddleware = (layer.route.stack ?? []).some(
          (item) => item.handle === authMiddleware,
        );
        for (const [metodo, activo] of Object.entries(layer.route.methods)) {
          if (activo && metodo !== "_all") {
            rutas.push({
              clave: `${metodo.toUpperCase()} ${base}${layer.route.path}`,
              usaAuthMiddleware,
            });
          }
        }
      } else if (layer.handle?.stack) {
        const prefijo = typeof layer.path === "string" ? layer.path : "";
        recorrer(layer.handle.stack, `${base}${prefijo}`);
      }
    }
  };

  recorrer(rootStack, "");
  return rutas;
}

describe("Sincronización de rutas y PERMISOS", () => {
  afterAll(async () => {
    await sequelize.close();
  });

  it("toda ruta registrada (salvo login, refresh y health) tiene entrada en PERMISOS y authMiddleware", async () => {
    const app = await prepararApp();
    const rutas = recolectarRutas(app);

    expect(rutas.length).toBeGreaterThan(0);

    const sinPermiso = rutas
      .filter((r) => !RUTAS_LIBRES.has(r.clave) && !PERMISOS[r.clave])
      .map((r) => r.clave);
    expect(sinPermiso).toEqual([]);

    const sinAuthMiddleware = rutas
      .filter((r) => !RUTAS_LIBRES.has(r.clave) && !r.usaAuthMiddleware)
      .map((r) => r.clave);
    expect(sinAuthMiddleware).toEqual([]);
  });

  it("cada entrada de PERMISOS corresponde a una ruta registrada en Express 5", async () => {
    const app = await prepararApp();
    const registradas = new Set(recolectarRutas(app).map((r) => r.clave));

    const permisosSinRuta = Object.keys(PERMISOS).filter(
      (clave) => !registradas.has(clave),
    );
    expect(permisosSinRuta).toEqual([]);
  });

  it("GET /api/health es pública y las rutas protegidas rechazan sin token", async () => {
    const app = await prepararApp();

    const health = await request(app).get("/api/health");
    expect(health.status).toBe(200);
    expect(health.body).toEqual({ status: "ok" });

    const protegida = await request(app).get("/api/hotels");
    expect(protegida.status).toBe(401);
  });
});
