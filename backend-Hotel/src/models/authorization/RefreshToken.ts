import { Model, DataTypes } from "sequelize";
import { sequelize } from "../../database/db";
import { User } from "./User";

export interface RefreshTokenI {
  id?: number;
  user_id?: number;
  token: string;
  device_info?: string | null;
  is_valid: boolean;
  expires_at: Date;
  created_at?: Date;
  updated_at?: Date;
}

export class RefreshToken extends Model {
  public id!: number;
  public user_id!: number;
  public token!: string;
  public device_info!: string | null;
  public is_valid!: boolean;
  public expires_at!: Date;
  public created_at!: Date;
  public updated_at!: Date;
}

RefreshToken.init(
  {
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "users",
        key: "id",
      },
    },
    token: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    device_info: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    is_valid: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    expires_at: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    created_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    updated_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    tableName: "refresh_tokens",
    sequelize,
    timestamps: false,
    hooks: {
      beforeCreate: (refreshToken: RefreshToken) => {
        const currentDate = new Date();
        refreshToken.created_at = currentDate;
        refreshToken.updated_at = currentDate;
      },
      beforeUpdate: (refreshToken: RefreshToken) => {
        refreshToken.updated_at = new Date();
      },
    },
  },
);

User.hasMany(RefreshToken, {
  foreignKey: "user_id",
  sourceKey: "id",
});
RefreshToken.belongsTo(User, {
  foreignKey: "user_id",
  targetKey: "id",
});
