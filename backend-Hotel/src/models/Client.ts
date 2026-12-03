import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../database/db";

export interface ClientI {
  id?: number;
  first_name: string;
  last_name: string;
  document: string;
  phone?: string | null;
  email?: string | null;
  nationality?: string | null;
  hotel_id: number;
  status: "ACTIVE" | "INACTIVE";
}

export type ClientCreationI = Optional<
  ClientI,
  "id" | "phone" | "email" | "nationality" | "status"
>;

export class Client extends Model<ClientI, ClientCreationI> implements ClientI {
  public id!: number;
  public first_name!: string;
  public last_name!: string;
  public document!: string;
  public phone!: string | null;
  public email!: string | null;
  public nationality!: string | null;
  public hotel_id!: number;
  public status!: "ACTIVE" | "INACTIVE";
}

Client.init(
  {
    first_name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    last_name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    document: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    phone: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    email: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    nationality: {
      type: DataTypes.STRING,
      allowNull: true,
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
      type: DataTypes.ENUM("ACTIVE", "INACTIVE"),
      defaultValue: "ACTIVE",
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: "Client",
    tableName: "clients",
    timestamps: false,
    indexes: [
      {
        unique: true,
        fields: ["hotel_id", "document"],
      },
    ],
  },
);
