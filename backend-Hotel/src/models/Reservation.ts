import { DataTypes, Model } from "sequelize";
import { sequelize } from "../database/db";

export type ReservationStatus =
  | "PENDING"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "CHECKED_OUT"
  | "CANCELLED";

export interface ReservationI {
  id?: number;
  reservation_date?: Date | null;
  start_date: string;
  end_date: string;
  checkin_date?: Date | null;
  checkout_date?: Date | null;
  number_of_guests: number;
  room_amount: number;
  notes?: string | null;
  client_id: number;
  room_id: number;
  rate_id?: number | null;
  hotel_id: number;
  status?: ReservationStatus;
}

export class Reservation extends Model<ReservationI> implements ReservationI {
  public id!: number;
  public reservation_date!: Date | null;
  public start_date!: string;
  public end_date!: string;
  public checkin_date!: Date | null;
  public checkout_date!: Date | null;
  public number_of_guests!: number;
  public room_amount!: number;
  public notes!: string | null;
  public client_id!: number;
  public room_id!: number;
  public rate_id!: number | null;
  public hotel_id!: number;
  public status!: ReservationStatus;
}

Reservation.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    reservation_date: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    start_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    end_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    checkin_date: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    checkout_date: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    number_of_guests: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    room_amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      get() {
        const raw = this.getDataValue("room_amount");
        return raw == null ? (raw as unknown as number) : Number(raw);
      },
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    client_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    room_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    rate_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "rates",
        key: "id",
      },
    },
    hotel_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "hotels",
        key: "id",
      },
    },
    status: {
      type: DataTypes.ENUM("PENDING", "CONFIRMED", "CHECKED_IN", "CHECKED_OUT", "CANCELLED"),
      defaultValue: "PENDING",
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: "Reservation",
    tableName: "reservations",
    timestamps: false,
  }
);
