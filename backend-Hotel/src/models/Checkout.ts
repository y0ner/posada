import { DataTypes, Model } from "sequelize";
import { sequelize } from "../database/db";

export interface CheckoutI {
  id?: number;
  time: Date;
  observation?: string | null;
  reservation_id: number;
}

export class Checkout extends Model<CheckoutI> implements CheckoutI {
  public id!: number;
  public time!: Date;
  public observation!: string | null;
  public reservation_id!: number;
}

Checkout.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    time: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    observation: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    reservation_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true,
    },
  },
  {
    sequelize,
    modelName: "Checkout",
    tableName: "checkouts",
    timestamps: false,
  }
);
