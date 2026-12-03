import { DataTypes, Model, Optional } from "sequelize";
import { sequelize } from "../database/db";
import { decimalANumero } from "../domain/catalogo";

export interface ServiceI {
  id?: number;
  name: string;
  description?: string | null;
  price: number;
  category?: string | null;
  status: "ACTIVE" | "INACTIVE";
}

export type ServiceCreationI = Optional<
  ServiceI,
  "id" | "description" | "category" | "status"
>;

export class Service
  extends Model<ServiceI, ServiceCreationI>
  implements ServiceI
{
  public id!: number;
  public name!: string;
  public description!: string | null;
  public price!: number;
  public category!: string | null;
  public status!: "ACTIVE" | "INACTIVE";
}

Service.init(
  {
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    price: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      get() {
        return decimalANumero(this.getDataValue("price"));
      },
    },
    category: {
      type: DataTypes.STRING,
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
    modelName: "Service",
    tableName: "services",
    timestamps: false,
  },
);
