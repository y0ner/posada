import { Faker, base, en, es, es_MX } from "@faker-js/faker";
import { Transaction } from "sequelize";
import {
  ESTADOS_QUE_OCUPAN,
  PaymentMethod,
  ReservationStatus,
  TarifaPlano,
  TemporadaPlano,
  calcularMontos,
  cotizar,
  seSolapan,
} from "../../domain/reservas";
import { sequelize } from "../db";
import { Checkin } from "../../models/Checkin";
import { Checkout } from "../../models/Checkout";
import { Client } from "../../models/Client";
import { Hotel } from "../../models/Hotel";
import { Payment } from "../../models/Payment";
import { Rate } from "../../models/Rate";
import { Reservation } from "../../models/Reservation";
import { ReservationService } from "../../models/ReservationService";
import { Room } from "../../models/Room";
import { RoomType } from "../../models/RoomType";
import { Season } from "../../models/Season";
import { Service } from "../../models/Service";
import { RoleUser } from "../../models/authorization/RoleUser";
import { User } from "../../models/authorization/User";
import { asegurarRoles } from "./base";

export const FECHA_REFERENCIA_DEMO = "2026-12-04";

export interface CredencialDemo {
  email: string;
  password: string;
  role: "admin" | "recepcion";
}

export interface HotelDemo {
  id: number;
  name: string;
  address: string;
  city: string;
  country: string;
  phone: string | null;
  stars: number | null;
  status: "ACTIVE" | "INACTIVE";
}

export interface RoomTypeDemo {
  id: number;
  name: string;
  description: string | null;
  max_people: number;
  includes_breakfast: boolean;
  status: "ACTIVE" | "INACTIVE";
}

export interface RoomDemo {
  id: number;
  number: number;
  floor: number;
  capacity: number;
  description: string | null;
  base_price: number;
  available: boolean;
  roomtype_id: number;
  hotel_id: number;
  status: "ACTIVE" | "INACTIVE";
}

export interface SeasonDemo {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  price_multiplier: number;
  hotel_id: number;
  status: "ACTIVE" | "INACTIVE";
}

export interface RateDemo {
  id: number;
  amount: number;
  currency: string;
  description: string | null;
  refundable: boolean;
  season_id: number;
  roomtype_id: number;
  status: "ACTIVE" | "INACTIVE";
}

export interface ServiceDemo {
  id: number;
  name: string;
  description: string | null;
  price: number;
  category: string | null;
  status: "ACTIVE" | "INACTIVE";
}

export interface ClientDemo {
  id: number;
  first_name: string;
  last_name: string;
  document: string;
  phone: string | null;
  email: string | null;
  nationality: string | null;
  hotel_id: number;
  status: "ACTIVE" | "INACTIVE";
}

export interface UserDemo {
  id: number;
  username: string;
  email: string;
  status: "ACTIVE" | "INACTIVE";
  avatar: string | null;
  hotel_id: number;
  roles: string[];
}

export interface ReservationDemo {
  id: number;
  reservation_date: string | null;
  start_date: string;
  end_date: string;
  checkin_date: string | null;
  checkout_date: string | null;
  number_of_guests: number;
  room_amount: number;
  notes: string | null;
  client_id: number;
  room_id: number;
  rate_id: number | null;
  hotel_id: number;
  status: ReservationStatus;
}

export interface ReservationServiceDemo {
  id: number;
  quantity: number;
  unit_price: number;
  reservation_id: number;
  service_id: number;
  status: "ACTIVE" | "INACTIVE";
}

export interface PaymentDemo {
  id: number;
  amount: number;
  method: PaymentMethod;
  currency: string;
  payment_date: string;
  reference: string | null;
  reservation_id: number;
  status: "ACTIVE" | "CANCELLED";
}

export interface CheckinDemo {
  id: number;
  time: string;
  observation: string | null;
  reservation_id: number;
}

export interface CheckoutDemo {
  id: number;
  time: string;
  observation: string | null;
  reservation_id: number;
}

export interface SemillaDemo {
  version: 1;
  reference_date: string;
  credentials: CredencialDemo[];
  tables: {
    hotels: HotelDemo[];
    room_types: RoomTypeDemo[];
    rooms: RoomDemo[];
    seasons: SeasonDemo[];
    rates: RateDemo[];
    services: ServiceDemo[];
    clients: ClientDemo[];
    users: UserDemo[];
    reservations: ReservationDemo[];
    reservation_services: ReservationServiceDemo[];
    payments: PaymentDemo[];
    checkins: CheckinDemo[];
    checkouts: CheckoutDemo[];
  };
}

interface ServicioReservaInput {
  serviceId: number;
  quantity: number;
}

interface PagoReservaInput {
  amount: number;
  method: PaymentMethod;
  paymentDate: string;
  status?: "ACTIVE" | "CANCELLED";
  reference?: string | null;
}

interface ReservaInput {
  roomNumber: number;
  clientId: number;
  startDate: string;
  endDate: string;
  guests: number;
  status: ReservationStatus;
  reservationDate?: string;
  notes?: string | null;
  services?: ServicioReservaInput[];
  payments?: PagoReservaInput[];
  checkinTime?: string;
  checkinObservation?: string | null;
  checkoutTime?: string;
  checkoutObservation?: string | null;
}

const UN_DIA_MS = 24 * 60 * 60 * 1000;

const CREDENCIALES_DEMO: CredencialDemo[] = [
  { email: "admin@posada.demo", password: "demo-admin", role: "admin" },
  { email: "recepcion@posada.demo", password: "demo-recepcion", role: "recepcion" },
];

const CLIENTES_NOMBRADOS: ReadonlyArray<{
  first_name: string;
  last_name: string;
  document: string;
  phone: string;
  email: string;
  nationality: string;
}> = [
  {
    first_name: "Ana Lucía",
    last_name: "Barros",
    document: "CC-1045612890",
    phone: "+57 315 555 0101",
    email: "ana.barros@posada.demo",
    nationality: "Colombia",
  },
  {
    first_name: "Kevin Andrés",
    last_name: "Iguarán",
    document: "CC-1122804319",
    phone: "+57 310 555 0102",
    email: "kevin.iguaran@posada.demo",
    nationality: "Colombia",
  },
  {
    first_name: "Mariana",
    last_name: "Pacheco Ríos",
    document: "CC-1048920145",
    phone: "+57 301 555 0103",
    email: "mariana.pacheco@posada.demo",
    nationality: "Colombia",
  },
  {
    first_name: "Julián",
    last_name: "Ospina",
    document: "CC-71389452",
    phone: "+57 312 555 0104",
    email: "julian.ospina@posada.demo",
    nationality: "Colombia",
  },
  {
    first_name: "Claudia",
    last_name: "Fernández",
    document: "CC-52841930",
    phone: "+57 314 555 0105",
    email: "claudia.fernandez@posada.demo",
    nationality: "Colombia",
  },
  {
    first_name: "Luis Felipe",
    last_name: "Brito",
    document: "CC-84092318",
    phone: "+57 300 555 0106",
    email: "luis.brito@posada.demo",
    nationality: "Colombia",
  },
  {
    first_name: "Sofía",
    last_name: "Arregocés",
    document: "CC-1118829401",
    phone: "+57 318 555 0107",
    email: "sofia.arregoces@posada.demo",
    nationality: "Colombia",
  },
  {
    first_name: "Hans",
    last_name: "Becker",
    document: "PA-DE4920184",
    phone: "+49 170 555 0108",
    email: "hans.becker@posada.demo",
    nationality: "Alemania",
  },
  {
    first_name: "Camille",
    last_name: "Durand",
    document: "PA-FR8831042",
    phone: "+33 6 55 50 01 09",
    email: "camille.durand@posada.demo",
    nationality: "Francia",
  },
  {
    first_name: "Rafael",
    last_name: "Epiayú",
    document: "CC-84071209",
    phone: "+57 316 555 0110",
    email: "rafael.epiayu@posada.demo",
    nationality: "Colombia",
  },
  {
    first_name: "Daniela",
    last_name: "Mejía Zuleta",
    document: "CC-1065812034",
    phone: "+57 317 555 0111",
    email: "daniela.mejia@posada.demo",
    nationality: "Colombia",
  },
  {
    first_name: "Óscar",
    last_name: "Pimienta",
    document: "CC-1118845920",
    phone: "+57 311 555 0112",
    email: "oscar.pimienta@posada.demo",
    nationality: "Colombia",
  },
];

function sumarDias(ymd: string, dias: number): string {
  const [anio, mes, dia] = ymd.split("-").map(Number);
  const ms = Date.UTC(anio, mes - 1, dia) + dias * UN_DIA_MS;
  return new Date(ms).toISOString().slice(0, 10);
}

function isoUtc(ymd: string, horaUtc = "15:00:00"): string {
  return `${ymd}T${horaUtc}.000Z`;
}

function slugAscii(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "");
}

function construirHabitaciones(): RoomDemo[] {
  const specs: Array<{
    number: number;
    floor: number;
    roomtype_id: number;
    capacity: number;
    base_price: number;
    available: boolean;
    description: string;
  }> = [];

  for (let n = 101; n <= 104; n++) {
    specs.push({
      number: n,
      floor: 1,
      roomtype_id: 1,
      capacity: 2,
      base_price: 180000,
      available: true,
      description: `Habitación sencilla ${n} en primer piso con acceso al patio interior.`,
    });
  }
  for (let n = 105; n <= 108; n++) {
    specs.push({
      number: n,
      floor: 1,
      roomtype_id: 2,
      capacity: 3,
      base_price: 240000,
      available: true,
      description: `Habitación doble ${n} en primer piso cerca de recepción.`,
    });
  }
  for (let n = 201; n <= 204; n++) {
    specs.push({
      number: n,
      floor: 2,
      roomtype_id: 2,
      capacity: 3,
      base_price: 240000,
      available: true,
      description: `Habitación doble ${n} en segundo piso con balcón lateral.`,
    });
  }
  for (let n = 205; n <= 207; n++) {
    specs.push({
      number: n,
      floor: 2,
      roomtype_id: 3,
      capacity: 5,
      base_price: 320000,
      available: true,
      description: `Habitación familiar ${n} en segundo piso con área de estar.`,
    });
  }
  specs.push({
    number: 208,
    floor: 2,
    roomtype_id: 4,
    capacity: 2,
    base_price: 450000,
    available: true,
    description: "Suite 208 en segundo piso con terraza privada y vista parcial al mar.",
  });
  for (let n = 301; n <= 304; n++) {
    specs.push({
      number: n,
      floor: 3,
      roomtype_id: 2,
      capacity: 3,
      base_price: 240000,
      available: true,
      description: `Habitación doble ${n} en tercer piso con excelente ventilación.`,
    });
  }
  specs.push({
    number: 305,
    floor: 3,
    roomtype_id: 3,
    capacity: 5,
    base_price: 320000,
    available: true,
    description: "Habitación familiar 305 en tercer piso con vista a la avenida primera.",
  });
  specs.push({
    number: 306,
    floor: 3,
    roomtype_id: 3,
    capacity: 5,
    base_price: 320000,
    available: false,
    description: "Habitación familiar 306 temporalmente fuera de servicio por mantenimiento.",
  });
  for (let n = 307; n <= 308; n++) {
    specs.push({
      number: n,
      floor: 3,
      roomtype_id: 4,
      capacity: 2,
      base_price: 450000,
      available: true,
      description: `Suite ${n} en tercer piso con vista panorámica al mar Caribe.`,
    });
  }

  return specs.map((spec, index) => ({
    id: index + 1,
    number: spec.number,
    floor: spec.floor,
    capacity: spec.capacity,
    description: spec.description,
    base_price: spec.base_price,
    available: spec.available,
    roomtype_id: spec.roomtype_id,
    hotel_id: 1,
    status: "ACTIVE",
  }));
}

function construirClientes(fakerDemo: Faker): ClientDemo[] {
  const clientes: ClientDemo[] = CLIENTES_NOMBRADOS.map((c, index) => ({
    id: index + 1,
    first_name: c.first_name,
    last_name: c.last_name,
    document: c.document,
    phone: c.phone,
    email: c.email,
    nationality: c.nationality,
    hotel_id: 1,
    status: "ACTIVE",
  }));

  const nacionalidadesExtra = [
    "Colombia",
    "Colombia",
    "Colombia",
    "Colombia",
    "España",
    "México",
    "Estados Unidos",
    "Argentina",
    "Brasil",
    "Países Bajos",
  ];

  for (let i = 0; i < 32; i++) {
    const id = clientes.length + 1;
    const first_name = fakerDemo.person.firstName();
    const last_name = `${fakerDemo.person.lastName()} ${fakerDemo.person.lastName()}`;
    const nationality =
      nacionalidadesExtra[
        fakerDemo.number.int({ min: 0, max: nacionalidadesExtra.length - 1 })
      ];
    const esExtranjero = nationality !== "Colombia";
    const numDoc = fakerDemo.number.int({ min: 10000000, max: 99999999 });
    const document = esExtranjero ? `PA-${id}${numDoc}` : `CC-${numDoc}${id}`;
    const prefijoTel = fakerDemo.number.int({ min: 300, max: 323 });
    const restoTel = fakerDemo.number.int({ min: 1000000, max: 9999999 });

    clientes.push({
      id,
      first_name,
      last_name,
      document,
      phone: `+57 ${prefijoTel} 555 ${String(restoTel).slice(0, 4)}`,
      email: `${slugAscii(first_name)}.${slugAscii(last_name)}.${id}@posada.demo`,
      nationality,
      hotel_id: 1,
      status: "ACTIVE",
    });
  }

  return clientes;
}

/**
 * Construye en memoria todo el conjunto de datos ficticios de la demo (determinista con seed 2041).
 * No accede a la base de datos ni depende de la fecha actual del sistema.
 */
export function construirDemo(): SemillaDemo {
  const fakerDemo = new Faker({ locale: [es_MX, es, en, base] });
  fakerDemo.seed(2041);

  const hotels: HotelDemo[] = [
    {
      id: 1,
      name: "Hotel Los Almendros",
      address: "Calle 1 # 7-42, Centro",
      city: "Riohacha",
      country: "Colombia",
      phone: "+57 315 555 0100",
      stars: 3,
      status: "ACTIVE",
    },
  ];

  const room_types: RoomTypeDemo[] = [
    {
      id: 1,
      name: "Sencilla",
      description: "Habitación cómoda para 1 o 2 personas con cama doble y aire acondicionado.",
      max_people: 2,
      includes_breakfast: false,
      status: "ACTIVE",
    },
    {
      id: 2,
      name: "Doble",
      description: "Habitación amplia con dos camas o cama queen para hasta 3 huéspedes.",
      max_people: 3,
      includes_breakfast: false,
      status: "ACTIVE",
    },
    {
      id: 3,
      name: "Familiar",
      description: "Habitación espaciosa para grupos familiares con desayuno incluido.",
      max_people: 5,
      includes_breakfast: true,
      status: "ACTIVE",
    },
    {
      id: 4,
      name: "Suite",
      description: "Suite superior con sala independiente, vista al mar y desayuno incluido.",
      max_people: 2,
      includes_breakfast: true,
      status: "ACTIVE",
    },
  ];

  const rooms = construirHabitaciones();

  const seasons: SeasonDemo[] = [
    {
      id: 1,
      name: "Temporada media",
      start_date: "2026-11-01",
      end_date: "2026-12-14",
      price_multiplier: 1,
      hotel_id: 1,
      status: "ACTIVE",
    },
    {
      id: 2,
      name: "Temporada alta de fin de año",
      start_date: "2026-12-15",
      end_date: "2027-01-15",
      price_multiplier: 1.3,
      hotel_id: 1,
      status: "ACTIVE",
    },
  ];

  const rates: RateDemo[] = [
    {
      id: 1,
      amount: 180000,
      currency: "COP",
      description: "Tarifa estándar temporada media - Sencilla",
      refundable: true,
      season_id: 1,
      roomtype_id: 1,
      status: "ACTIVE",
    },
    {
      id: 2,
      amount: 240000,
      currency: "COP",
      description: "Tarifa estándar temporada media - Doble",
      refundable: true,
      season_id: 1,
      roomtype_id: 2,
      status: "ACTIVE",
    },
    {
      id: 3,
      amount: 320000,
      currency: "COP",
      description: "Tarifa estándar temporada media - Familiar",
      refundable: true,
      season_id: 1,
      roomtype_id: 3,
      status: "ACTIVE",
    },
    {
      id: 4,
      amount: 450000,
      currency: "COP",
      description: "Tarifa estándar temporada media - Suite",
      refundable: true,
      season_id: 1,
      roomtype_id: 4,
      status: "ACTIVE",
    },
    {
      id: 5,
      amount: 234000,
      currency: "COP",
      description: "Tarifa temporada alta fin de año - Sencilla",
      refundable: false,
      season_id: 2,
      roomtype_id: 1,
      status: "ACTIVE",
    },
    {
      id: 6,
      amount: 312000,
      currency: "COP",
      description: "Tarifa temporada alta fin de año - Doble",
      refundable: false,
      season_id: 2,
      roomtype_id: 2,
      status: "ACTIVE",
    },
    {
      id: 7,
      amount: 416000,
      currency: "COP",
      description: "Tarifa temporada alta fin de año - Familiar",
      refundable: false,
      season_id: 2,
      roomtype_id: 3,
      status: "ACTIVE",
    },
    {
      id: 8,
      amount: 585000,
      currency: "COP",
      description: "Tarifa temporada alta fin de año - Suite",
      refundable: false,
      season_id: 2,
      roomtype_id: 4,
      status: "ACTIVE",
    },
  ];

  const services: ServiceDemo[] = [
    {
      id: 1,
      name: "Desayuno",
      description: "Desayuno típico guajiro o americano servido en el restaurante.",
      price: 25000,
      category: "Alimentación",
      status: "ACTIVE",
    },
    {
      id: 2,
      name: "Lavandería",
      description: "Lavado y planchado completo por carga de ropa.",
      price: 38000,
      category: "Lavandería",
      status: "ACTIVE",
    },
    {
      id: 3,
      name: "Minibar",
      description: "Consumo de bebidas frías y pasabocas del minibar.",
      price: 18000,
      category: "Consumos",
      status: "ACTIVE",
    },
    {
      id: 4,
      name: "Transporte aeropuerto",
      description: "Traslado privado entre el aeropuerto Almirante Padilla y el hotel.",
      price: 45000,
      category: "Transporte",
      status: "ACTIVE",
    },
    {
      id: 5,
      name: "Tour Cabo de la Vela",
      description: "Excursión de día completo al Cabo de la Vela y Pilón de Azúcar.",
      price: 180000,
      category: "Tours",
      status: "ACTIVE",
    },
  ];

  const clients = construirClientes(fakerDemo);

  const users: UserDemo[] = [
    {
      id: 1,
      username: "Admin Los Almendros",
      email: "admin@posada.demo",
      status: "ACTIVE",
      avatar: null,
      hotel_id: 1,
      roles: ["admin"],
    },
    {
      id: 2,
      username: "Recepción Los Almendros",
      email: "recepcion@posada.demo",
      status: "ACTIVE",
      avatar: null,
      hotel_id: 1,
      roles: ["recepcion"],
    },
  ];

  const roomByNumber = new Map(rooms.map((r) => [r.number, r]));
  const roomTypeById = new Map(room_types.map((rt) => [rt.id, rt]));
  const serviceById = new Map(services.map((s) => [s.id, s]));
  const temporadasPlanas: TemporadaPlano[] = seasons.map((s) => ({
    id: s.id,
    start_date: s.start_date,
    end_date: s.end_date,
    price_multiplier: s.price_multiplier,
    status: s.status,
  }));
  const tarifasPlanas: TarifaPlano[] = rates.map((r) => ({
    id: r.id,
    season_id: r.season_id,
    roomtype_id: r.roomtype_id,
    amount: r.amount,
    currency: r.currency,
    status: r.status,
  }));

  const reservations: ReservationDemo[] = [];
  const reservation_services: ReservationServiceDemo[] = [];
  const payments: PaymentDemo[] = [];
  const checkins: CheckinDemo[] = [];
  const checkouts: CheckoutDemo[] = [];

  const roomIntervals = new Map<number, Array<{ start_date: string; end_date: string }>>();
  for (const room of rooms) {
    roomIntervals.set(room.id, []);
  }

  const estaLibre = (roomNumber: number, startDate: string, endDate: string): boolean => {
    const room = roomByNumber.get(roomNumber);
    if (!room || !room.available) return false;
    const intervalos = roomIntervals.get(room.id) ?? [];
    return !intervalos.some((rango) =>
      seSolapan(rango, { start_date: startDate, end_date: endDate }),
    );
  };

  const registrarReserva = (input: ReservaInput): {
    reservation: ReservationDemo;
    totalAmount: number;
    balance: number;
  } => {
    const room = roomByNumber.get(input.roomNumber);
    if (!room) {
      throw new Error(`Habitación ${input.roomNumber} no encontrada en la demo`);
    }
    if (!room.available && input.status !== "CANCELLED") {
      throw new Error(`La habitación ${input.roomNumber} está fuera de servicio`);
    }
    const roomType = roomTypeById.get(room.roomtype_id)!;
    const capMax = Math.min(room.capacity, roomType.max_people);
    if (input.guests < 1 || input.guests > capMax) {
      throw new Error(
        `Huéspedes (${input.guests}) supera capacidad (${capMax}) en habitación ${input.roomNumber}`,
      );
    }
    if (input.status !== "CANCELLED" && !estaLibre(input.roomNumber, input.startDate, input.endDate)) {
      throw new Error(
        `Solape en habitación ${input.roomNumber} (${input.startDate} a ${input.endDate})`,
      );
    }

    const cotizacion = cotizar(
      input.startDate,
      input.endDate,
      { basePrice: room.base_price, roomtypeId: room.roomtype_id },
      temporadasPlanas,
      tarifasPlanas,
    );

    const reservationId = reservations.length + 1;

    const itemsServicios: ReservationServiceDemo[] = [];
    for (const srv of input.services ?? []) {
      const catalogo = serviceById.get(srv.serviceId);
      if (!catalogo) {
        throw new Error(`Servicio ${srv.serviceId} no encontrado`);
      }
      const item: ReservationServiceDemo = {
        id: reservation_services.length + 1,
        quantity: srv.quantity,
        unit_price: catalogo.price,
        reservation_id: reservationId,
        service_id: catalogo.id,
        status: "ACTIVE",
      };
      itemsServicios.push(item);
      reservation_services.push(item);
    }

    const itemsPagos: PaymentDemo[] = (input.payments ?? []).map((pago) => {
      const idx = payments.length + 1;
      const prefijo =
        pago.method === "TRANSFER" ? "TRF" : pago.method === "CARD" ? "POS" : "REC";
      const pagoRow: PaymentDemo = {
        id: idx,
        amount: pago.amount,
        method: pago.method,
        currency: "COP",
        payment_date: pago.paymentDate,
        reference:
          pago.reference !== undefined
            ? pago.reference
            : pago.method === "CASH"
              ? null
              : `${prefijo}-${pago.paymentDate.slice(0, 10).replace(/-/g, "")}-${String(idx).padStart(3, "0")}`,
        reservation_id: reservationId,
        status: pago.status ?? "ACTIVE",
      };
      payments.push(pagoRow);
      return pagoRow;
    });

    const montos = calcularMontos(cotizacion.room_amount, itemsServicios, itemsPagos);
    if (montos.balance < 0) {
      throw new Error(
        `Saldo negativo (${montos.balance}) en reserva ${reservationId} (${input.startDate}..${input.endDate})`,
      );
    }
    if (input.status === "CHECKED_OUT" && montos.balance !== 0) {
      throw new Error(
        `Reserva CHECKED_OUT ${reservationId} quedó con saldo ${montos.balance}`,
      );
    }
    if (input.status === "CANCELLED" && montos.paid_amount > 0) {
      throw new Error(`Reserva CANCELLED ${reservationId} tiene pagos activos`);
    }

    const fechaReserva =
      input.reservationDate ?? isoUtc(sumarDias(input.startDate, -3), "16:20:00");
    const checkinIso =
      input.status === "CHECKED_IN" || input.status === "CHECKED_OUT"
        ? (input.checkinTime ?? isoUtc(input.startDate, "19:15:00"))
        : null;
    const checkoutIso =
      input.status === "CHECKED_OUT"
        ? (input.checkoutTime ?? isoUtc(input.endDate, "16:05:00"))
        : null;

    const reserva: ReservationDemo = {
      id: reservationId,
      reservation_date: fechaReserva,
      start_date: input.startDate,
      end_date: input.endDate,
      checkin_date: checkinIso,
      checkout_date: checkoutIso,
      number_of_guests: input.guests,
      room_amount: cotizacion.room_amount,
      notes: input.notes ?? null,
      client_id: input.clientId,
      room_id: room.id,
      rate_id: cotizacion.breakdown[0]?.rate_id ?? null,
      hotel_id: 1,
      status: input.status,
    };
    reservations.push(reserva);

    if (input.status !== "CANCELLED") {
      roomIntervals.get(room.id)!.push({
        start_date: input.startDate,
        end_date: input.endDate,
      });
    }

    if (checkinIso) {
      checkins.push({
        id: checkins.length + 1,
        time: checkinIso,
        observation: input.checkinObservation ?? "Registro completado sin novedad.",
        reservation_id: reservationId,
      });
    }

    if (checkoutIso) {
      checkouts.push({
        id: checkouts.length + 1,
        time: checkoutIso,
        observation: input.checkoutObservation ?? "Entrega de habitación y paz y salvo.",
        reservation_id: reservationId,
      });
    }

    return {
      reservation: reserva,
      totalAmount: montos.total_amount,
      balance: montos.balance,
    };
  };

  const cotizarTotal = (
    roomNumber: number,
    startDate: string,
    endDate: string,
    srvList: ServicioReservaInput[] = [],
  ): number => {
    const room = roomByNumber.get(roomNumber)!;
    const c = cotizar(
      startDate,
      endDate,
      { basePrice: room.base_price, roomtypeId: room.roomtype_id },
      temporadasPlanas,
      tarifasPlanas,
    );
    const srvMonto = srvList.reduce((acc, s) => acc + serviceById.get(s.serviceId)!.price * s.quantity, 0);
    return c.room_amount + srvMonto;
  };

  // --- 1. Reservas del corte 2026-12-04 (14 en casa, 4 salidas, 6 llegadas) ---

  // 14 en casa que siguen después del 2026-12-04 (CHECKED_IN)
  const stayOvers: Array<{
    room: number;
    clientId: number;
    start: string;
    end: string;
    guests: number;
    services: ServicioReservaInput[];
    paidRatio: number;
    method: PaymentMethod;
    notes?: string;
  }> = [
    { room: 101, clientId: 3, start: "2026-12-02", end: "2026-12-06", guests: 1, services: [{ serviceId: 1, quantity: 2 }], paidRatio: 0.5, method: "CARD" },
    { room: 103, clientId: 4, start: "2026-12-01", end: "2026-12-05", guests: 2, services: [{ serviceId: 4, quantity: 1 }], paidRatio: 0, method: "TRANSFER" },
    { room: 104, clientId: 5, start: "2026-12-03", end: "2026-12-07", guests: 1, services: [], paidRatio: 0, method: "CASH" },
    { room: 105, clientId: 6, start: "2026-12-02", end: "2026-12-05", guests: 2, services: [{ serviceId: 1, quantity: 4 }], paidRatio: 0.5, method: "CARD" },
    { room: 107, clientId: 7, start: "2026-12-01", end: "2026-12-06", guests: 3, services: [{ serviceId: 5, quantity: 1 }], paidRatio: 0.4, method: "TRANSFER" },
    { room: 108, clientId: 8, start: "2026-12-02", end: "2026-12-08", guests: 2, services: [{ serviceId: 4, quantity: 1 }, { serviceId: 5, quantity: 2 }], paidRatio: 0.4, method: "CARD", notes: "Huésped extranjero, guía en inglés." },
    { room: 201, clientId: 9, start: "2026-12-03", end: "2026-12-07", guests: 2, services: [{ serviceId: 2, quantity: 1 }], paidRatio: 0.5, method: "TRANSFER" },
    { room: 202, clientId: 10, start: "2026-12-01", end: "2026-12-05", guests: 2, services: [{ serviceId: 3, quantity: 2 }], paidRatio: 0, method: "CASH" },
    { room: 204, clientId: 13, start: "2026-12-02", end: "2026-12-06", guests: 3, services: [{ serviceId: 1, quantity: 3 }], paidRatio: 0.4, method: "CARD" },
    { room: 206, clientId: 14, start: "2026-12-01", end: "2026-12-07", guests: 4, services: [{ serviceId: 2, quantity: 1 }, { serviceId: 5, quantity: 2 }], paidRatio: 0.4, method: "TRANSFER" },
    { room: 208, clientId: 15, start: "2026-12-02", end: "2026-12-06", guests: 2, services: [{ serviceId: 3, quantity: 2 }], paidRatio: 0.5, method: "CARD", notes: "Celebración aniversario." },
    { room: 301, clientId: 16, start: "2026-12-03", end: "2026-12-08", guests: 2, services: [], paidRatio: 0, method: "CASH" },
    { room: 305, clientId: 17, start: "2026-12-01", end: "2026-12-05", guests: 5, services: [{ serviceId: 4, quantity: 1 }], paidRatio: 0.4, method: "TRANSFER" },
    { room: 307, clientId: 18, start: "2026-12-03", end: "2026-12-07", guests: 2, services: [{ serviceId: 5, quantity: 1 }], paidRatio: 0.5, method: "CARD" },
  ];

  for (const s of stayOvers) {
    const total = cotizarTotal(s.room, s.start, s.end, s.services);
    const pagoMonto = Math.round((total * s.paidRatio) / 1000) * 1000;
    const pagos: PagoReservaInput[] =
      pagoMonto > 0
        ? [{ amount: pagoMonto, method: s.method, paymentDate: isoUtc(s.start, "19:30:00") }]
        : [];
    registrarReserva({
      roomNumber: s.room,
      clientId: s.clientId,
      startDate: s.start,
      endDate: s.end,
      guests: s.guests,
      status: "CHECKED_IN",
      notes: s.notes,
      services: s.services,
      payments: pagos,
    });
  }

  // 4 salidas del 2026-12-04: Kevin (304, CHECKED_IN con saldo 186000) + 3 CHECKED_OUT pagadas
  registrarReserva({
    roomNumber: 304,
    clientId: 2, // Kevin Andrés Iguarán
    startDate: "2026-12-02",
    endDate: "2026-12-04",
    guests: 2,
    status: "CHECKED_IN",
    notes: "Pendiente liquidar consumos antes de entregar llaves.",
    services: [
      { serviceId: 1, quantity: 2 },
      { serviceId: 2, quantity: 1 },
      { serviceId: 3, quantity: 1 },
    ],
    payments: [
      {
        amount: 400000,
        method: "TRANSFER",
        paymentDate: isoUtc("2026-12-02", "19:45:00"),
      },
    ],
    checkinObservation: "Check-in con abono inicial por transferencia.",
  });

  const salidasPagadasDec4: Array<{
    room: number;
    clientId: number;
    start: string;
    guests: number;
    services: ServicioReservaInput[];
    method: PaymentMethod;
  }> = [
    { room: 102, clientId: 11, start: "2026-12-01", guests: 1, services: [{ serviceId: 1, quantity: 2 }], method: "CARD" },
    { room: 106, clientId: 12, start: "2026-12-02", guests: 2, services: [{ serviceId: 2, quantity: 1 }], method: "CASH" },
    { room: 203, clientId: 19, start: "2026-12-01", guests: 2, services: [{ serviceId: 3, quantity: 1 }], method: "TRANSFER" },
  ];

  for (const dep of salidasPagadasDec4) {
    const total = cotizarTotal(dep.room, dep.start, "2026-12-04", dep.services);
    const abonoNov = dep.start === "2026-12-01" ? Math.round((total * 0.4) / 1000) * 1000 : 0;
    const pagos: PagoReservaInput[] = [];
    if (abonoNov > 0) {
      pagos.push({
        amount: abonoNov,
        method: "TRANSFER",
        paymentDate: isoUtc(dep.start, "19:10:00"),
      });
    }
    pagos.push({
      amount: total - abonoNov,
      method: dep.method,
      paymentDate: isoUtc("2026-12-04", "15:20:00"),
    });
    registrarReserva({
      roomNumber: dep.room,
      clientId: dep.clientId,
      startDate: dep.start,
      endDate: "2026-12-04",
      guests: dep.guests,
      status: "CHECKED_OUT",
      services: dep.services,
      payments: pagos,
    });
  }

  // 6 llegadas del 2026-12-04: 4 CONFIRMED (ocupan noche 2026-12-04) + 2 PENDING
  const llegadasDec4: Array<{
    room: number;
    clientId: number;
    end: string;
    guests: number;
    status: "CONFIRMED" | "PENDING";
    deposit: number;
    method: PaymentMethod;
  }> = [
    { room: 102, clientId: 20, end: "2026-12-07", guests: 1, status: "CONFIRMED", deposit: 180000, method: "TRANSFER" },
    { room: 205, clientId: 21, end: "2026-12-07", guests: 4, status: "CONFIRMED", deposit: 320000, method: "CARD" },
    { room: 207, clientId: 22, end: "2026-12-08", guests: 3, status: "CONFIRMED", deposit: 400000, method: "CASH" },
    { room: 308, clientId: 23, end: "2026-12-06", guests: 2, status: "CONFIRMED", deposit: 450000, method: "TRANSFER" },
    { room: 302, clientId: 24, end: "2026-12-06", guests: 2, status: "PENDING", deposit: 0, method: "CASH" },
    { room: 303, clientId: 25, end: "2026-12-08", guests: 2, status: "PENDING", deposit: 0, method: "CASH" },
  ];

  for (const arr of llegadasDec4) {
    registrarReserva({
      roomNumber: arr.room,
      clientId: arr.clientId,
      startDate: "2026-12-04",
      endDate: arr.end,
      guests: arr.guests,
      status: arr.status,
      payments:
        arr.deposit > 0
          ? [{ amount: arr.deposit, method: arr.method, paymentDate: isoUtc("2026-12-03", "17:00:00") }]
          : [],
    });
  }

  // --- 2. Reserva destacada: Ana Lucía Barros (CONFIRMED, saldo 1080000) ---
  registrarReserva({
    roomNumber: 205,
    clientId: 1, // Ana Lucía Barros
    startDate: "2026-12-12",
    endDate: "2026-12-17",
    guests: 3,
    status: "CONFIRMED",
    reservationDate: isoUtc("2026-12-02", "15:10:00"),
    notes: "Solicita habitación en piso tranquilo; abono anticipado por transferencia.",
    services: [
      { serviceId: 1, quantity: 6 }, // Desayuno x6
      { serviceId: 2, quantity: 1 }, // Lavandería x1
    ],
    payments: [
      {
        amount: 900000,
        method: "TRANSFER",
        paymentDate: isoUtc("2026-12-02", "16:30:00"),
      },
    ],
  });

  // --- 3. Salidas pagadas del 1 al 3 de diciembre (CHECKED_OUT) ---
  const salidasEarlyDec: Array<{
    room: number;
    clientId: number;
    start: string;
    end: string;
    guests: number;
    services: ServicioReservaInput[];
    method: PaymentMethod;
  }> = [
    { room: 101, clientId: 26, start: "2026-11-28", end: "2026-12-01", guests: 2, services: [{ serviceId: 1, quantity: 2 }], method: "CASH" },
    { room: 103, clientId: 27, start: "2026-11-29", end: "2026-12-01", guests: 1, services: [], method: "CARD" },
    { room: 104, clientId: 28, start: "2026-11-29", end: "2026-12-02", guests: 2, services: [{ serviceId: 4, quantity: 1 }], method: "TRANSFER" },
    { room: 105, clientId: 29, start: "2026-11-28", end: "2026-12-02", guests: 3, services: [{ serviceId: 5, quantity: 1 }], method: "CARD" },
    { room: 201, clientId: 30, start: "2026-11-29", end: "2026-12-03", guests: 2, services: [{ serviceId: 2, quantity: 1 }], method: "CASH" },
    { room: 208, clientId: 31, start: "2026-11-28", end: "2026-12-02", guests: 2, services: [{ serviceId: 4, quantity: 1 }, { serviceId: 3, quantity: 2 }], method: "TRANSFER" },
    { room: 307, clientId: 32, start: "2026-11-30", end: "2026-12-03", guests: 2, services: [{ serviceId: 5, quantity: 1 }], method: "CARD" },
    { room: 308, clientId: 33, start: "2026-11-29", end: "2026-12-03", guests: 2, services: [{ serviceId: 3, quantity: 1 }], method: "CASH" },
  ];

  for (const r of salidasEarlyDec) {
    const total = cotizarTotal(r.room, r.start, r.end, r.services);
    const abonoNov = Math.round((total * 0.5) / 1000) * 1000;
    registrarReserva({
      roomNumber: r.room,
      clientId: r.clientId,
      startDate: r.start,
      endDate: r.end,
      guests: r.guests,
      status: "CHECKED_OUT",
      services: r.services,
      payments: [
        {
          amount: abonoNov,
          method: "TRANSFER",
          paymentDate: isoUtc(r.start, "19:15:00"),
        },
        {
          amount: total - abonoNov,
          method: r.method,
          paymentDate: isoUtc(r.end, "16:10:00"),
        },
      ],
    });
  }

  // --- 4. Reservas futuras (2026-12-05 a 2027-01-14) ---
  const futurasEspecificas: Array<{
    room: number;
    clientId: number;
    start: string;
    end: string;
    guests: number;
    status: "CONFIRMED" | "PENDING";
    services: ServicioReservaInput[];
    deposit: number;
    method: PaymentMethod;
  }> = [
    { room: 103, clientId: 34, start: "2026-12-05", end: "2026-12-08", guests: 2, status: "CONFIRMED", services: [{ serviceId: 1, quantity: 2 }], deposit: 0, method: "TRANSFER" },
    { room: 105, clientId: 35, start: "2026-12-05", end: "2026-12-09", guests: 2, status: "CONFIRMED", services: [], deposit: 0, method: "CARD" },
    { room: 305, clientId: 36, start: "2026-12-05", end: "2026-12-10", guests: 4, status: "PENDING", services: [{ serviceId: 4, quantity: 1 }], deposit: 0, method: "CASH" },
    { room: 101, clientId: 37, start: "2026-12-06", end: "2026-12-10", guests: 1, status: "CONFIRMED", services: [], deposit: 0, method: "CASH" },
    { room: 308, clientId: 38, start: "2026-12-06", end: "2026-12-11", guests: 2, status: "CONFIRMED", services: [{ serviceId: 5, quantity: 1 }], deposit: 450000, method: "CARD" },
    { room: 205, clientId: 39, start: "2026-12-07", end: "2026-12-11", guests: 3, status: "CONFIRMED", services: [], deposit: 320000, method: "TRANSFER" },
    { room: 207, clientId: 40, start: "2026-12-08", end: "2026-12-12", guests: 4, status: "PENDING", services: [], deposit: 0, method: "CASH" },
    { room: 201, clientId: 41, start: "2026-12-08", end: "2026-12-13", guests: 2, status: "CONFIRMED", services: [{ serviceId: 1, quantity: 4 }], deposit: 0, method: "CASH" },
    { room: 206, clientId: 42, start: "2026-12-09", end: "2026-12-14", guests: 5, status: "CONFIRMED", services: [{ serviceId: 2, quantity: 1 }], deposit: 0, method: "TRANSFER" },
    { room: 208, clientId: 43, start: "2026-12-09", end: "2026-12-13", guests: 2, status: "PENDING", services: [], deposit: 0, method: "CASH" },
    { room: 301, clientId: 44, start: "2026-12-10", end: "2026-12-14", guests: 2, status: "CONFIRMED", services: [], deposit: 0, method: "CASH" },
    { room: 104, clientId: 13, start: "2026-12-11", end: "2026-12-16", guests: 2, status: "CONFIRMED", services: [], deposit: 0, method: "CARD" },
  ];

  for (const f of futurasEspecificas) {
    registrarReserva({
      roomNumber: f.room,
      clientId: f.clientId,
      startDate: f.start,
      endDate: f.end,
      guests: f.guests,
      status: f.status,
      reservationDate: isoUtc("2026-12-03", "18:00:00"),
      services: f.services,
      payments:
        f.deposit > 0
          ? [{ amount: f.deposit, method: f.method, paymentDate: isoUtc("2026-12-03", "18:30:00") }]
          : [],
    });
  }

  // Temporada alta de fin de año (2026-12-15 a 2027-01-14) con faker
  const habitacionesOperativas = rooms.filter((r) => r.available);
  const metodos: PaymentMethod[] = ["CASH", "CARD", "TRANSFER"];

  for (let intento = 0; intento < 36; intento++) {
    const room =
      habitacionesOperativas[
        fakerDemo.number.int({ min: 0, max: habitacionesOperativas.length - 1 })
      ];
    const offsetInicio = fakerDemo.number.int({ min: 11, max: 36 }); // 2026-12-15 .. 2027-01-09
    const noches = fakerDemo.number.int({ min: 2, max: 6 });
    const startDate = sumarDias(FECHA_REFERENCIA_DEMO, offsetInicio);
    const endDate = sumarDias(startDate, noches);
    if (!estaLibre(room.number, startDate, endDate)) continue;

    const roomType = roomTypeById.get(room.roomtype_id)!;
    const capMax = Math.min(room.capacity, roomType.max_people);
    const guests = fakerDemo.number.int({ min: 1, max: capMax });
    const clientId = fakerDemo.number.int({ min: 1, max: clients.length });
    const status: ReservationStatus =
      fakerDemo.number.int({ min: 1, max: 10 }) <= 7 ? "CONFIRMED" : "PENDING";

    const srvList: ServicioReservaInput[] = [];
    if (fakerDemo.number.int({ min: 1, max: 10 }) <= 4) {
      srvList.push({
        serviceId: fakerDemo.number.int({ min: 1, max: services.length }),
        quantity: fakerDemo.number.int({ min: 1, max: 3 }),
      });
    }

    registrarReserva({
      roomNumber: room.number,
      clientId,
      startDate,
      endDate,
      guests,
      status,
      reservationDate: isoUtc("2026-12-04", "14:20:00"),
      services: srvList,
      payments: [],
    });
  }

  // --- 5. Historia de noviembre (CHECKED_OUT pagadas, meta cercana a 61.230.000) ---
  const ingresosNoviembreActual = () =>
    payments
      .filter((p) => p.status === "ACTIVE" && p.payment_date.startsWith("2026-11"))
      .reduce((acc, p) => acc + p.amount, 0);

  const META_NOVIEMBRE = 61230000;

  for (let intento = 0; intento < 240; intento++) {
    const actualNov = ingresosNoviembreActual();
    if (actualNov >= META_NOVIEMBRE - 500000) break;

    const room =
      habitacionesOperativas[
        fakerDemo.number.int({ min: 0, max: habitacionesOperativas.length - 1 })
      ];
    const diaInicio = fakerDemo.number.int({ min: 1, max: 26 });
    const noches = fakerDemo.number.int({ min: 2, max: 4 });
    const startDate = sumarDias("2026-11-01", diaInicio - 1);
    const endDate = sumarDias(startDate, noches);
    if (endDate > "2026-11-28") continue;
    if (!estaLibre(room.number, startDate, endDate)) continue;

    const roomType = roomTypeById.get(room.roomtype_id)!;
    const capMax = Math.min(room.capacity, roomType.max_people);
    const guests = fakerDemo.number.int({ min: 1, max: capMax });
    const clientId = fakerDemo.number.int({ min: 3, max: clients.length });

    const srvList: ServicioReservaInput[] = [];
    if (fakerDemo.number.int({ min: 1, max: 10 }) <= 5) {
      srvList.push({
        serviceId: fakerDemo.number.int({ min: 1, max: services.length }),
        quantity: fakerDemo.number.int({ min: 1, max: 3 }),
      });
    }

    const total = cotizarTotal(room.number, startDate, endDate, srvList);
    if (actualNov + total > META_NOVIEMBRE + 250000) continue;

    const metodo1 = metodos[fakerDemo.number.int({ min: 0, max: metodos.length - 1 })];
    const metodo2 = metodos[fakerDemo.number.int({ min: 0, max: metodos.length - 1 })];
    const dividirPago = total >= 400000 && fakerDemo.number.int({ min: 0, max: 1 }) === 1;

    const pagos: PagoReservaInput[] = dividirPago
      ? [
          {
            amount: Math.round((total * 0.5) / 1000) * 1000,
            method: metodo1,
            paymentDate: isoUtc(startDate, "19:00:00"),
          },
          {
            amount: total - Math.round((total * 0.5) / 1000) * 1000,
            method: metodo2,
            paymentDate: isoUtc(endDate, "16:15:00"),
          },
        ]
      : [
          {
            amount: total,
            method: metodo1,
            paymentDate: isoUtc(endDate, "16:15:00"),
          },
        ];

    registrarReserva({
      roomNumber: room.number,
      clientId,
      startDate,
      endDate,
      guests,
      status: "CHECKED_OUT",
      services: srvList,
      payments: pagos,
    });
  }

  // Ajuste fino natural de noviembre con estancias cortas válidas al final del mes (hasta 2026-11-30)
  const faltanteNov = META_NOVIEMBRE - ingresosNoviembreActual();
  if (faltanteNov > 180000) {
    for (const room of habitacionesOperativas) {
      const faltaAhora = META_NOVIEMBRE - ingresosNoviembreActual();
      if (faltaAhora < 180000) break;
      const start = "2026-11-28";
      const end = "2026-11-30";
      if (!estaLibre(room.number, start, end)) continue;
      const totalBase = cotizarTotal(room.number, start, end, []);
      if (totalBase > faltaAhora + 120000) continue;
      const metodo = metodos[room.number % metodos.length];
      registrarReserva({
        roomNumber: room.number,
        clientId: ((room.id * 3) % clients.length) + 1,
        startDate: start,
        endDate: end,
        guests: 1,
        status: "CHECKED_OUT",
        payments: [{ amount: totalBase, method: metodo, paymentDate: isoUtc(end, "16:00:00") }],
      });
    }
  }

  // --- 6. Algunas reservas CANCELLED (incluye pagos anulados para probar exclusión) ---
  registrarReserva({
    roomNumber: 205,
    clientId: 14,
    startDate: "2026-11-12",
    endDate: "2026-11-15",
    guests: 3,
    status: "CANCELLED",
    notes: "Cancelada por reprogramación de vuelo; abono devuelto.",
    payments: [
      {
        amount: 320000,
        method: "TRANSFER",
        paymentDate: isoUtc("2026-11-08", "15:00:00"),
        status: "CANCELLED",
      },
    ],
  });

  registrarReserva({
    roomNumber: 307,
    clientId: 15,
    startDate: "2026-11-22",
    endDate: "2026-11-24",
    guests: 2,
    status: "CANCELLED",
    notes: "Cliente canceló antes del vencimiento sin cargos.",
    payments: [],
  });

  registrarReserva({
    roomNumber: 204,
    clientId: 16,
    startDate: "2026-12-10",
    endDate: "2026-12-13",
    guests: 2,
    status: "CANCELLED",
    notes: "Cancelación solicitada el 2 de diciembre; pago anulado.",
    payments: [
      {
        amount: 240000,
        method: "CARD",
        paymentDate: isoUtc("2026-12-02", "14:40:00"),
        status: "CANCELLED",
      },
    ],
  });

  registrarReserva({
    roomNumber: 308,
    clientId: 17,
    startDate: "2026-12-22",
    endDate: "2026-12-26",
    guests: 2,
    status: "CANCELLED",
    notes: "Reserva cancelada por cambio de itinerario.",
    payments: [],
  });

  // --- 7. Ajuste fino de ingresos de diciembre (1 al 4 de dic) cerca de 18.640.000 ---
  const META_DICIEMBRE = 18640000;
  const ingresosDiciembreActual = () =>
    payments
      .filter((p) => p.status === "ACTIVE" && p.payment_date.startsWith("2026-12"))
      .reduce((acc, p) => acc + p.amount, 0);

  let diferenciaDic = META_DICIEMBRE - ingresosDiciembreActual();
  if (diferenciaDic > 0) {
    // Agrega abonos parciales válidos a reservas CONFIRMED futuras (excluye clientes destacados)
    for (const reserva of reservations) {
      if (diferenciaDic <= 0) break;
      if (
        reserva.status !== "CONFIRMED" ||
        reserva.start_date <= FECHA_REFERENCIA_DEMO ||
        reserva.client_id <= 12
      ) {
        continue;
      }
      const srvsReserva = reservation_services.filter((s) => s.reservation_id === reserva.id);
      const pagosReserva = payments.filter((p) => p.reservation_id === reserva.id);
      const montos = calcularMontos(reserva.room_amount, srvsReserva, pagosReserva);
      if (montos.balance <= 0) continue;

      const abonoMaximo = Math.min(montos.balance, diferenciaDic);
      const montoAbono = Math.floor(abonoMaximo / 1000) * 1000;
      if (montoAbono <= 0) continue;

      const idx = payments.length + 1;
      const metodo = metodos[idx % metodos.length];
      const prefijo = metodo === "TRANSFER" ? "TRF" : metodo === "CARD" ? "POS" : "REC";
      payments.push({
        id: idx,
        amount: montoAbono,
        method: metodo,
        currency: "COP",
        payment_date: isoUtc("2026-12-04", "14:45:00"),
        reference: metodo === "CASH" ? null : `${prefijo}-20261204-${String(idx).padStart(3, "0")}`,
        reservation_id: reserva.id,
        status: "ACTIVE",
      });
      diferenciaDic -= montoAbono;
    }
  }

  return {
    version: 1,
    reference_date: FECHA_REFERENCIA_DEMO,
    credentials: CREDENCIALES_DEMO.map((c) => ({ ...c })),
    tables: {
      hotels,
      room_types,
      rooms,
      seasons,
      rates,
      services,
      clients,
      users,
      reservations,
      reservation_services,
      payments,
      checkins,
      checkouts,
    },
  };
}

/** Verifica consistencia básica en desarrollo antes de insertar la semilla demo. */
export function validarConsistenciaDemo(demo: SemillaDemo): void {
  const roomTypePorId = new Map(demo.tables.room_types.map((rt) => [rt.id, rt]));
  const roomPorId = new Map(demo.tables.rooms.map((r) => [r.id, r]));
  const ocupadasPorHabitacion = new Map<number, Array<{ start_date: string; end_date: string }>>();

  for (const res of demo.tables.reservations) {
    const room = roomPorId.get(res.room_id)!;
    const rt = roomTypePorId.get(room.roomtype_id)!;
    if (res.number_of_guests > Math.min(room.capacity, rt.max_people)) {
      throw new Error(`Reserva ${res.id} supera la capacidad de la habitación`);
    }
    if (ESTADOS_QUE_OCUPAN.includes(res.status as (typeof ESTADOS_QUE_OCUPAN)[number])) {
      const lista = ocupadasPorHabitacion.get(res.room_id) ?? [];
      if (lista.some((r) => seSolapan(r, res))) {
        throw new Error(`Doble reserva detectada en habitación ${room.number}`);
      }
      lista.push({ start_date: res.start_date, end_date: res.end_date });
      ocupadasPorHabitacion.set(res.room_id, lista);
    }
    const srvs = demo.tables.reservation_services.filter((s) => s.reservation_id === res.id);
    const pags = demo.tables.payments.filter((p) => p.reservation_id === res.id);
    const montos = calcularMontos(res.room_amount, srvs, pags);
    if (montos.balance < 0) {
      throw new Error(`Reserva ${res.id} tiene saldo negativo`);
    }
  }
}

async function insertarDemoEnTransaccion(
  demo: SemillaDemo,
  transaction: Transaction,
): Promise<void> {
  const roles = await asegurarRoles(transaction);
  const hotelDemo = demo.tables.hotels[0];

  const [hotel] = await Hotel.findOrCreate({
    where: { name: hotelDemo.name },
    defaults: {
      name: hotelDemo.name,
      address: hotelDemo.address,
      city: hotelDemo.city,
      country: hotelDemo.country,
      phone: hotelDemo.phone,
      stars: hotelDemo.stars,
      status: hotelDemo.status,
    },
    transaction,
  });

  const roomTypeMap = new Map<number, number>();
  for (const rt of demo.tables.room_types) {
    const [row] = await RoomType.findOrCreate({
      where: { name: rt.name },
      defaults: {
        name: rt.name,
        description: rt.description,
        max_people: rt.max_people,
        includes_breakfast: rt.includes_breakfast,
        status: rt.status,
      },
      transaction,
    });
    roomTypeMap.set(rt.id, row.id);
  }

  const roomMap = new Map<number, number>();
  for (const r of demo.tables.rooms) {
    const [row] = await Room.findOrCreate({
      where: { hotel_id: hotel.id, number: r.number },
      defaults: {
        number: r.number,
        floor: r.floor,
        capacity: r.capacity,
        description: r.description,
        base_price: r.base_price,
        available: r.available,
        roomtype_id: roomTypeMap.get(r.roomtype_id)!,
        hotel_id: hotel.id,
        status: r.status,
      },
      transaction,
    });
    roomMap.set(r.id, row.id);
  }

  const seasonMap = new Map<number, number>();
  for (const s of demo.tables.seasons) {
    const [row] = await Season.findOrCreate({
      where: { hotel_id: hotel.id, name: s.name },
      defaults: {
        name: s.name,
        start_date: s.start_date,
        end_date: s.end_date,
        price_multiplier: s.price_multiplier,
        hotel_id: hotel.id,
        status: s.status,
      },
      transaction,
    });
    seasonMap.set(s.id, row.id);
  }

  const rateMap = new Map<number, number>();
  for (const rate of demo.tables.rates) {
    const seasonId = seasonMap.get(rate.season_id)!;
    const roomtypeId = roomTypeMap.get(rate.roomtype_id)!;
    const [row] = await Rate.findOrCreate({
      where: { season_id: seasonId, roomtype_id: roomtypeId, status: rate.status },
      defaults: {
        amount: rate.amount,
        currency: rate.currency,
        description: rate.description,
        refundable: rate.refundable,
        season_id: seasonId,
        roomtype_id: roomtypeId,
        status: rate.status,
      },
      transaction,
    });
    rateMap.set(rate.id, row.id);
  }

  const serviceMap = new Map<number, number>();
  for (const srv of demo.tables.services) {
    const [row] = await Service.findOrCreate({
      where: { name: srv.name },
      defaults: {
        name: srv.name,
        description: srv.description,
        price: srv.price,
        category: srv.category,
        status: srv.status,
      },
      transaction,
    });
    serviceMap.set(srv.id, row.id);
  }

  const clientMap = new Map<number, number>();
  for (const cl of demo.tables.clients) {
    const [row] = await Client.findOrCreate({
      where: { hotel_id: hotel.id, document: cl.document },
      defaults: {
        first_name: cl.first_name,
        last_name: cl.last_name,
        document: cl.document,
        phone: cl.phone,
        email: cl.email,
        nationality: cl.nationality,
        hotel_id: hotel.id,
        status: cl.status,
      },
      transaction,
    });
    clientMap.set(cl.id, row.id);
  }

  const credencialPorEmail = new Map(demo.credentials.map((c) => [c.email, c.password]));
  for (const u of demo.tables.users) {
    const password = credencialPorEmail.get(u.email);
    if (!password) {
      throw new Error(`Falta credencial demo para el usuario ${u.email}`);
    }
    const [user] = await User.findOrCreate({
      where: { email: u.email },
      defaults: {
        username: u.username,
        email: u.email,
        password,
        status: u.status,
        avatar: u.avatar,
        hotel_id: hotel.id,
      },
      transaction,
    });
    if (user.hotel_id !== hotel.id) {
      await user.update({ hotel_id: hotel.id }, { transaction });
    }
    for (const rolNombre of u.roles) {
      const rol = roles[rolNombre as keyof typeof roles];
      if (!rol) continue;
      await RoleUser.findOrCreate({
        where: { user_id: user.id, role_id: rol.id },
        defaults: {
          user_id: user.id,
          role_id: rol.id,
          is_active: "ACTIVE",
        },
        transaction,
      });
    }
  }

  // Si ya hay reservas cargadas en el hotel de la demo, evita duplicar en ejecuciones repetidas
  const reservasExistentes = await Reservation.count({
    where: { hotel_id: hotel.id },
    transaction,
  });
  if (reservasExistentes > 0) {
    return;
  }

  const reservationMap = new Map<number, number>();
  for (const res of demo.tables.reservations) {
    const creada = await Reservation.create(
      {
        reservation_date: res.reservation_date ? new Date(res.reservation_date) : null,
        start_date: res.start_date,
        end_date: res.end_date,
        checkin_date: res.checkin_date ? new Date(res.checkin_date) : null,
        checkout_date: res.checkout_date ? new Date(res.checkout_date) : null,
        number_of_guests: res.number_of_guests,
        room_amount: res.room_amount,
        notes: res.notes,
        client_id: clientMap.get(res.client_id)!,
        room_id: roomMap.get(res.room_id)!,
        rate_id: res.rate_id !== null ? (rateMap.get(res.rate_id) ?? null) : null,
        hotel_id: hotel.id,
        status: res.status,
      },
      { transaction },
    );
    reservationMap.set(res.id, creada.id);
  }

  if (demo.tables.reservation_services.length > 0) {
    await ReservationService.bulkCreate(
      demo.tables.reservation_services.map((item) => ({
        quantity: item.quantity,
        unit_price: item.unit_price,
        reservation_id: reservationMap.get(item.reservation_id)!,
        service_id: serviceMap.get(item.service_id)!,
        status: item.status,
      })),
      { transaction },
    );
  }

  if (demo.tables.payments.length > 0) {
    await Payment.bulkCreate(
      demo.tables.payments.map((pago) => ({
        amount: pago.amount,
        method: pago.method,
        currency: pago.currency,
        payment_date: new Date(pago.payment_date),
        reference: pago.reference,
        reservation_id: reservationMap.get(pago.reservation_id)!,
        status: pago.status,
      })),
      { transaction },
    );
  }

  if (demo.tables.checkins.length > 0) {
    await Checkin.bulkCreate(
      demo.tables.checkins.map((ci) => ({
        time: new Date(ci.time),
        observation: ci.observation,
        reservation_id: reservationMap.get(ci.reservation_id)!,
      })),
      { transaction },
    );
  }

  if (demo.tables.checkouts.length > 0) {
    await Checkout.bulkCreate(
      demo.tables.checkouts.map((co) => ({
        time: new Date(co.time),
        observation: co.observation,
        reservation_id: reservationMap.get(co.reservation_id)!,
      })),
      { transaction },
    );
  }
}

/** Inserta en la base de datos los datos del hotel ficticio de la demo de forma idempotente. */
export async function sembrarDemo(): Promise<SemillaDemo> {
  const demo = construirDemo();
  validarConsistenciaDemo(demo);

  await sequelize.transaction(async (transaction) => {
    await insertarDemoEnTransaccion(demo, transaction);
  });

  return demo;
}
