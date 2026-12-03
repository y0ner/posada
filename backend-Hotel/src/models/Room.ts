import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../database/db";
import { decimalANumero } from "../domain/catalogo";

export interface RoomI {
  id?: number;
  number: number;
  floor: number;
  capacity: number;
  description?: string | null;
  base_price: number;
  available: boolean;
  roomtype_id: number;
  hotel_id: number;
  status: "ACTIVE" | "INACTIVE";
}

export type RoomCreationI = Optional<
  RoomI,
  "id" | "description" | "available" | "status"
>;

export class Room extends Model<RoomI, RoomCreationI> implements RoomI {
  public id!: number;
  public number!: number;
  public floor!: number;
  public capacity!: number;
  public description!: string | null;
  public base_price!: number;
  public available!: boolean;
  public roomtype_id!: number;
  public hotel_id!: number;
  public status!: "ACTIVE" | "INACTIVE";
}

Room.init(
  {
    number: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    floor: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    capacity: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    base_price: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      get() {
        return decimalANumero(this.getDataValue("base_price"));
      },
    },
    available: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    roomtype_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    hotel_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM("ACTIVE", "INACTIVE"),
      defaultValue: "ACTIVE",
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: "Room",
    tableName: "rooms",
    timestamps: false,
    indexes: [
      {
        unique: true,
        fields: ["hotel_id", "number"],
      },
    ],
  },
);
