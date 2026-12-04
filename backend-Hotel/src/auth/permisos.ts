export const ROLES = ["admin", "recepcion"] as const;
export type Rol = (typeof ROLES)[number];

const SOLO_ADMIN: readonly Rol[] = ["admin"];
const AMBOS_ROLES: readonly Rol[] = ["admin", "recepcion"];

// Tabla centralizada de permisos por método y patrón de ruta Express según docs/api.md.
// Las rutas públicas (GET /api/health, POST /api/auth/login, POST /api/auth/refresh)
// no pasan por authMiddleware y quedan fuera de esta tabla.
export const PERMISOS: Record<string, readonly string[]> = {
  // Autenticación y usuarios
  "POST /api/auth/logout": AMBOS_ROLES,
  "GET /api/auth/me": AMBOS_ROLES,
  "GET /api/users": SOLO_ADMIN,
  "GET /api/users/:id": SOLO_ADMIN,
  "POST /api/users": SOLO_ADMIN,
  "PATCH /api/users/:id": SOLO_ADMIN,
  "DELETE /api/users/:id": SOLO_ADMIN,
  "GET /api/roles": SOLO_ADMIN,

  // Catálogo: hoteles
  "GET /api/hotels": AMBOS_ROLES,
  "GET /api/hotels/:id": AMBOS_ROLES,
  "POST /api/hotels": SOLO_ADMIN,
  "PATCH /api/hotels/:id": SOLO_ADMIN,
  "DELETE /api/hotels/:id": SOLO_ADMIN,

  // Catálogo: tipos de habitación
  "GET /api/room-types": AMBOS_ROLES,
  "GET /api/room-types/:id": AMBOS_ROLES,
  "POST /api/room-types": SOLO_ADMIN,
  "PATCH /api/room-types/:id": SOLO_ADMIN,
  "DELETE /api/room-types/:id": SOLO_ADMIN,

  // Catálogo: habitaciones
  "GET /api/rooms": AMBOS_ROLES,
  "GET /api/rooms/:id": AMBOS_ROLES,
  "POST /api/rooms": SOLO_ADMIN,
  "PATCH /api/rooms/:id": SOLO_ADMIN,
  "DELETE /api/rooms/:id": SOLO_ADMIN,

  // Catálogo: temporadas
  "GET /api/seasons": AMBOS_ROLES,
  "GET /api/seasons/:id": AMBOS_ROLES,
  "POST /api/seasons": SOLO_ADMIN,
  "PATCH /api/seasons/:id": SOLO_ADMIN,
  "DELETE /api/seasons/:id": SOLO_ADMIN,

  // Catálogo: tarifas
  "GET /api/rates": AMBOS_ROLES,
  "GET /api/rates/:id": AMBOS_ROLES,
  "POST /api/rates": SOLO_ADMIN,
  "PATCH /api/rates/:id": SOLO_ADMIN,
  "DELETE /api/rates/:id": SOLO_ADMIN,

  // Catálogo: servicios
  "GET /api/services": AMBOS_ROLES,
  "GET /api/services/:id": AMBOS_ROLES,
  "POST /api/services": SOLO_ADMIN,
  "PATCH /api/services/:id": SOLO_ADMIN,
  "DELETE /api/services/:id": SOLO_ADMIN,

  // Catálogo: clientes (lectura y escritura también para recepción)
  "GET /api/clients": AMBOS_ROLES,
  "GET /api/clients/:id": AMBOS_ROLES,
  "POST /api/clients": AMBOS_ROLES,
  "PATCH /api/clients/:id": AMBOS_ROLES,
  "DELETE /api/clients/:id": AMBOS_ROLES,

  // Reservas y operación
  "GET /api/reservations": AMBOS_ROLES,
  "GET /api/reservations/quote": AMBOS_ROLES,
  "GET /api/reservations/availability": AMBOS_ROLES,
  "GET /api/reservations/:id": AMBOS_ROLES,
  "POST /api/reservations": AMBOS_ROLES,
  "PATCH /api/reservations/:id": AMBOS_ROLES,
  "POST /api/reservations/:id/confirm": AMBOS_ROLES,
  "POST /api/reservations/:id/cancel": AMBOS_ROLES,
  "POST /api/reservations/:id/check-in": AMBOS_ROLES,
  "POST /api/reservations/:id/check-out": AMBOS_ROLES,
  "GET /api/checkins": AMBOS_ROLES,
  "GET /api/checkouts": AMBOS_ROLES,

  // Servicios de una reserva
  "GET /api/reservations/:id/services": AMBOS_ROLES,
  "POST /api/reservations/:id/services": AMBOS_ROLES,
  "DELETE /api/reservations/:id/services/:itemId": AMBOS_ROLES,

  // Pagos
  "GET /api/payments": AMBOS_ROLES,
  "GET /api/payments/:id": AMBOS_ROLES,
  "POST /api/payments": AMBOS_ROLES,
  "POST /api/payments/:id/void": AMBOS_ROLES,

  // Tablero
  "GET /api/dashboard": AMBOS_ROLES,
};

export function puedeAcceder(
  roles: readonly string[],
  metodo: string,
  ruta: string,
): boolean {
  if (!Array.isArray(roles) || roles.length === 0) return false;
  const rutaNormalizada = ruta.length > 1 && ruta.endsWith("/") ? ruta.slice(0, -1) : ruta;
  const clave = `${metodo.toUpperCase()} ${rutaNormalizada}`;
  const permitidos = PERMISOS[clave];
  if (!permitidos) return false;
  return roles.some((rol) => permitidos.includes(rol));
}
