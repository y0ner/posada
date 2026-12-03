import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../database/db";

export interface RoomTypeI {
  id?: number;
  name: string;
  description?: string | null;
  max_people: number;
  includes_breakfast: boolean;
  status: "ACTIVE" | "INACTIVE";
}

export type RoomTypeCreationI = Optional<
  RoomTypeI,
  "id" | "description" | "includes_breakfast" | "status"
>;

export class RoomType
  extends Model<RoomTypeI, RoomTypeCreationI>
  implements RoomTypeI
{
  public id!: number;
  public name!: string;
  public description!: string | null;
  public max_people!: number;
  public includes_breakfast!: boolean;
  public status!: "ACTIVE" | "INACTIVE";
}

RoomType.init(
  {
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    max_people: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    includes_breakfast: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    status: {
      type: DataTypes.ENUM("ACTIVE", "INACTIVE"),
      defaultValue: "ACTIVE",
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: "RoomType",
    tableName: "roomtypes",
    timestamps: false,
  },
);
