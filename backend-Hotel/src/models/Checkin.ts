import { DataTypes, Model } from "sequelize";
import { sequelize } from "../database/db";

export interface CheckinI {
  id?: number;
  time: Date;
  observation?: string | null;
  reservation_id: number;
}

export class Checkin extends Model<CheckinI> implements CheckinI {
  public id!: number;
  public time!: Date;
  public observation!: string | null;
  public reservation_id!: number;
}

Checkin.init(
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
    modelName: "Checkin",
    tableName: "checkins",
    timestamps: false,
  }
);
