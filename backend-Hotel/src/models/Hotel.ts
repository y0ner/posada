import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../database/db";

export interface HotelI {
  id?: number;
  name: string;
  address: string;
  city: string;
  country: string;
  phone?: string | null;
  stars?: number | null;
  status: "ACTIVE" | "INACTIVE";
}

export type HotelCreationI = Optional<HotelI, "id" | "phone" | "stars" | "status">;

export class Hotel extends Model<HotelI, HotelCreationI> implements HotelI {
  public id!: number;
  public name!: string;
  public address!: string;
  public city!: string;
  public country!: string;
  public phone!: string | null;
  public stars!: number | null;
  public status!: "ACTIVE" | "INACTIVE";
}

Hotel.init(
  {
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    address: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    city: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    country: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    phone: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    stars: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM("ACTIVE", "INACTIVE"),
      defaultValue: "ACTIVE",
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: "Hotel",
    tableName: "hotels",
    timestamps: false,
  },
);
