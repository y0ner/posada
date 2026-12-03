import { DataTypes, Model } from "sequelize";
import { sequelize } from "../database/db";

export interface ReservationServiceI {
  id?: number;
  quantity: number;
  unit_price: number;
  reservation_id: number;
  service_id: number;
  status?: "ACTIVE" | "INACTIVE";
}

export class ReservationService
  extends Model<ReservationServiceI>
  implements ReservationServiceI
{
  public id!: number;
  public quantity!: number;
  public unit_price!: number;
  public reservation_id!: number;
  public service_id!: number;
  public status!: "ACTIVE" | "INACTIVE";
}

ReservationService.init(
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    unit_price: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      get() {
        const raw = this.getDataValue("unit_price");
        return raw == null ? (raw as unknown as number) : Number(raw);
      },
    },
    reservation_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    service_id: {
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
    modelName: "ReservationService",
    tableName: "reservationservices",
    timestamps: false,
  }
);
