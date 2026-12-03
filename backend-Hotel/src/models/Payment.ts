import { DataTypes, Model } from "sequelize";
import { sequelize } from "../database/db";

export type PaymentMethod = "CASH" | "CARD" | "TRANSFER";

export interface PaymentI {
  id?: number;
  amount: number;
  method: PaymentMethod;
  currency?: string;
  payment_date?: Date;
  reference?: string | null;
  reservation_id: number;
  status?: "ACTIVE" | "CANCELLED";
}

export class Payment extends Model<PaymentI> implements PaymentI {
  public id!: number;
  public amount!: number;
  public method!: PaymentMethod;
  public currency!: string;
  public payment_date!: Date;
  public reference!: string | null;
  public reservation_id!: number;
  public status!: "ACTIVE" | "CANCELLED";
}

Payment.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      get() {
        const raw = this.getDataValue("amount");
        return raw == null ? (raw as unknown as number) : Number(raw);
      },
    },
    method: {
      type: DataTypes.ENUM("CASH", "CARD", "TRANSFER"),
      allowNull: false,
    },
    currency: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "COP",
    },
    payment_date: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    reference: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    reservation_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM("ACTIVE", "CANCELLED"),
      defaultValue: "ACTIVE",
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: "Payment",
    tableName: "payments",
    timestamps: false,
  }
);
