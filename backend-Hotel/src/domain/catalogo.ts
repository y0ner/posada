import { z } from "zod";

export interface RangoTemporada {
  start_date: string;
  end_date: string;
}

export interface TemporadaExistente extends RangoTemporada {
  id: number;
  name?: string;
  status?: "ACTIVE" | "INACTIVE";
}

/**
 * Convierte valores DECIMAL devueltos por Sequelize (string o number) a number.
 */
export function decimalANumero(valor: unknown): number {
  if (valor === null || valor === undefined) {
    return valor as unknown as number;
  }
  return Number(valor);
}

/**
 * Comprueba si dos temporadas con fechas inclusivas (YYYY-MM-DD) se solapan.
 */
export function temporadasSeSolapan(a: RangoTemporada, b: RangoTemporada): boolean {
  return a.start_date <= b.end_date && a.end_date >= b.start_date;
}

/**
 * Busca la primera temporada activa existente que se solapa con la nueva,
 * excluyendo opcionalmente un id (útil al editar).
 */
export function buscarSolape<T extends TemporadaExistente>(
  nueva: RangoTemporada,
  existentes: readonly T[],
  excluirId?: number,
): T | undefined {
  return existentes.find(
    (temporada) =>
      temporada.id !== excluirId &&
      temporada.status !== "INACTIVE" &&
      temporadasSeSolapan(nueva, temporada),
  );
}

const aNumero = (valor: unknown): unknown => {
  if (typeof valor === "number") return valor;
  if (typeof valor === "string" && valor.trim() !== "") return Number(valor);
  return valor;
};

const aNumeroOpcionalQuery = (valor: unknown): unknown => {
  if (valor === undefined || valor === null) return undefined;
  if (typeof valor === "string" && valor.trim() === "") return undefined;
  return aNumero(valor);
};

const textoOpcionalQuery = z.preprocess(
  (valor) => (typeof valor === "string" && valor.trim() === "" ? undefined : valor),
  z.string().trim().optional(),
);

const numero = (mensaje: string) =>
  z.preprocess(aNumero, z.number({ message: mensaje }));

const enteroPositivo = (mensaje: string) =>
  numero(mensaje).pipe(z.number().int(mensaje).positive(mensaje));

const textoRequerido = (campo: string) =>
  z
    .string({ message: `${campo} es requerido` })
    .trim()
    .min(1, `${campo} es requerido`);

const textoOpcional = z.string().trim().nullable().optional();

export const estadoCatalogoSchema = z.enum(["ACTIVE", "INACTIVE"], {
  message: "El estado debe ser ACTIVE o INACTIVE",
});

export const fechaIsoSchema = z.iso.date("Fecha inválida (use formato YYYY-MM-DD)");

export const idParamSchema = z.object({
  id: enteroPositivo("El identificador debe ser un entero positivo"),
});

// --- Esquemas de Hotel ---

const hotelBaseSchema = z.object({
  name: textoRequerido("El nombre"),
  address: textoRequerido("La dirección"),
  city: textoRequerido("La ciudad"),
  country: textoRequerido("El país"),
  phone: textoOpcional,
  stars: numero("Las estrellas deben ser un número")
    .pipe(
      z
        .number()
        .int("Las estrellas deben ser un entero")
        .min(1, "Las estrellas deben estar entre 1 y 5")
        .max(5, "Las estrellas deben estar entre 1 y 5"),
    )
    .nullable()
    .optional(),
  status: estadoCatalogoSchema.optional(),
});

export const hotelCreateSchema = hotelBaseSchema;
export const hotelUpdateSchema = hotelBaseSchema.partial();

// --- Esquemas de RoomType ---

const roomTypeBaseSchema = z.object({
  name: textoRequerido("El nombre"),
  description: textoOpcional,
  max_people: numero("La capacidad máxima debe ser un número").pipe(
    z
      .number()
      .int("La capacidad máxima debe ser un entero")
      .min(1, "La capacidad máxima debe ser al menos 1"),
  ),
  includes_breakfast: z.boolean({
    message: "includes_breakfast debe ser booleano",
  }),
  status: estadoCatalogoSchema.optional(),
});

export const roomTypeCreateSchema = roomTypeBaseSchema.extend({
  includes_breakfast: roomTypeBaseSchema.shape.includes_breakfast.default(false),
});
export const roomTypeUpdateSchema = roomTypeBaseSchema.partial();

// --- Esquemas de Room ---

const roomBaseSchema = z.object({
  number: enteroPositivo("El número de habitación debe ser un entero positivo"),
  floor: numero("El piso debe ser un número").pipe(
    z.number().int("El piso debe ser un entero"),
  ),
  capacity: numero("La capacidad debe ser un número").pipe(
    z
      .number()
      .int("La capacidad debe ser un entero")
      .min(1, "La capacidad debe ser al menos 1"),
  ),
  description: textoOpcional,
  base_price: numero("El precio base debe ser un número").pipe(
    z.number().min(0, "El precio base no puede ser negativo"),
  ),
  available: z.boolean({ message: "available debe ser booleano" }),
  roomtype_id: enteroPositivo("El tipo de habitación es inválido"),
  hotel_id: enteroPositivo("El hotel es inválido").optional(),
  status: estadoCatalogoSchema.optional(),
});

export const roomCreateSchema = roomBaseSchema.extend({
  available: roomBaseSchema.shape.available.default(true),
});
export const roomUpdateSchema = roomBaseSchema.partial();

// --- Esquemas de Season ---

const seasonBaseSchema = z.object({
  name: textoRequerido("El nombre"),
  start_date: fechaIsoSchema,
  end_date: fechaIsoSchema,
  price_multiplier: numero("El multiplicador de precio debe ser un número").pipe(
    z.number().positive("El multiplicador de precio debe ser mayor a 0"),
  ),
  hotel_id: enteroPositivo("El hotel es inválido").optional(),
  status: estadoCatalogoSchema.optional(),
});

export const seasonCreateSchema = seasonBaseSchema.refine(
  (datos) => datos.end_date >= datos.start_date,
  {
    message: "La fecha de fin debe ser mayor o igual a la fecha de inicio",
    path: ["end_date"],
  },
);

export const seasonUpdateSchema = seasonBaseSchema
  .partial()
  .refine(
    (datos) =>
      !datos.start_date || !datos.end_date || datos.end_date >= datos.start_date,
    {
      message: "La fecha de fin debe ser mayor o igual a la fecha de inicio",
      path: ["end_date"],
    },
  );

// --- Esquemas de Rate ---

const rateBaseSchema = z.object({
  amount: numero("El monto debe ser un número").pipe(
    z.number().min(0, "El monto no puede ser negativo"),
  ),
  currency: z
    .string({ message: "La moneda debe ser texto" })
    .trim()
    .min(1, "La moneda no puede estar vacía")
    .max(10, "La moneda es demasiado larga"),
  description: textoOpcional,
  refundable: z.boolean({ message: "refundable debe ser booleano" }),
  season_id: enteroPositivo("La temporada es inválida"),
  roomtype_id: enteroPositivo("El tipo de habitación es inválido"),
  status: estadoCatalogoSchema.optional(),
});

export const rateCreateSchema = rateBaseSchema.extend({
  currency: rateBaseSchema.shape.currency.default("COP"),
  refundable: rateBaseSchema.shape.refundable.default(false),
});
export const rateUpdateSchema = rateBaseSchema.partial();

// --- Esquemas de Service ---

const serviceBaseSchema = z.object({
  name: textoRequerido("El nombre"),
  description: textoOpcional,
  price: numero("El precio debe ser un número").pipe(
    z.number().min(0, "El precio no puede ser negativo"),
  ),
  category: textoOpcional,
  status: estadoCatalogoSchema.optional(),
});

export const serviceCreateSchema = serviceBaseSchema;
export const serviceUpdateSchema = serviceBaseSchema.partial();

// --- Esquemas de Client ---

const clientBaseSchema = z.object({
  first_name: textoRequerido("El nombre"),
  last_name: textoRequerido("El apellido"),
  document: textoRequerido("El documento"),
  phone: textoOpcional,
  email: z
    .string({ message: "El correo debe ser texto" })
    .trim()
    .pipe(z.email("Correo electrónico inválido"))
    .nullable()
    .optional(),
  nationality: textoOpcional,
  hotel_id: enteroPositivo("El hotel es inválido").optional(),
  status: estadoCatalogoSchema.optional(),
});

export const clientCreateSchema = clientBaseSchema;
export const clientUpdateSchema = clientBaseSchema.partial();

// --- Esquemas de filtros (query) ---

const statusQueryOpcional = z.preprocess(
  (valor) => (typeof valor === "string" && valor.trim() === "" ? undefined : valor),
  estadoCatalogoSchema.optional(),
);

const idQueryOpcional = (mensaje: string) =>
  z.preprocess(
    aNumeroOpcionalQuery,
    z.number({ message: mensaje }).int(mensaje).positive(mensaje).optional(),
  );

const fechaQueryOpcional = z.preprocess(
  (valor) => (typeof valor === "string" && valor.trim() === "" ? undefined : valor),
  fechaIsoSchema.optional(),
);

export const baseListQuerySchema = z.object({
  status: statusQueryOpcional,
});

export const roomListQuerySchema = z.object({
  status: statusQueryOpcional,
  hotel_id: idQueryOpcional("El hotel es inválido"),
  roomtype_id: idQueryOpcional("El tipo de habitación es inválido"),
});

export const seasonListQuerySchema = z
  .object({
    status: statusQueryOpcional,
    hotel_id: idQueryOpcional("El hotel es inválido"),
    from: fechaQueryOpcional,
    to: fechaQueryOpcional,
  })
  .refine((datos) => !datos.from || !datos.to || datos.to >= datos.from, {
    message: "La fecha 'to' debe ser mayor o igual a 'from'",
    path: ["to"],
  });

export const rateListQuerySchema = z.object({
  status: statusQueryOpcional,
  hotel_id: idQueryOpcional("El hotel es inválido"),
  season_id: idQueryOpcional("La temporada es inválida"),
  roomtype_id: idQueryOpcional("El tipo de habitación es inválido"),
});

export const serviceListQuerySchema = z.object({
  status: statusQueryOpcional,
  category: textoOpcionalQuery,
});

export const clientListQuerySchema = z.object({
  status: statusQueryOpcional,
  hotel_id: idQueryOpcional("El hotel es inválido"),
  q: textoOpcionalQuery,
});
