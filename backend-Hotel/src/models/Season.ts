import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../database/db";
import { decimalANumero } from "../domain/catalogo";

export interface SeasonI {
  id?: number;
  name: string;
  start_date: string;
  end_date: string;
  price_multiplier: number;
  hotel_id: number;
  status: "ACTIVE" | "INACTIVE";
}

export type SeasonCreationI = Optional<SeasonI, "id" | "status">;

export class Season extends Model<SeasonI, SeasonCreationI> implements SeasonI {
  public id!: number;
  public name!: string;
  public start_date!: string;
  public end_date!: string;
  public price_multiplier!: number;
  public hotel_id!: number;
  public status!: "ACTIVE" | "INACTIVE";
}

Season.init(
  {
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    start_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    end_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    price_multiplier: {
      type: DataTypes.DECIMAL(8, 4),
      allowNull: false,
      get() {
        return decimalANumero(this.getDataValue("price_multiplier"));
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
      type: DataTypes.ENUM("ACTIVE", "INACTIVE"),
      defaultValue: "ACTIVE",
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: "Season",
    tableName: "seasons",
    timestamps: false,
  },
);
