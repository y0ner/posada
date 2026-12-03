import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../database/db";
import { decimalANumero } from "../domain/catalogo";

export interface RateI {
  id?: number;
  amount: number;
  currency: string;
  description?: string | null;
  refundable: boolean;
  season_id: number;
  roomtype_id: number;
  status: "ACTIVE" | "INACTIVE";
}

export type RateCreationI = Optional<
  RateI,
  "id" | "currency" | "description" | "refundable" | "status"
>;

export class Rate extends Model<RateI, RateCreationI> implements RateI {
  public id!: number;
  public amount!: number;
  public currency!: string;
  public description!: string | null;
  public refundable!: boolean;
  public season_id!: number;
  public roomtype_id!: number;
  public status!: "ACTIVE" | "INACTIVE";
}

Rate.init(
  {
    amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      get() {
        return decimalANumero(this.getDataValue("amount"));
      },
    },
    currency: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "COP",
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    refundable: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    season_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    roomtype_id: {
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
    modelName: "Rate",
    tableName: "rates",
    timestamps: false,
  },
);
