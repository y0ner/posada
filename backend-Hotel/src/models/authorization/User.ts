import { Model, DataTypes } from "sequelize";
import bcrypt from "bcryptjs";
import { sequelize } from "../../database/db";
import type { Hotel } from "../Hotel";
import { Role } from "./Role";
import { RoleUser } from "./RoleUser";

export interface UserI {
  id?: number;
  username: string;
  email: string;
  password: string;
  status: "ACTIVE" | "INACTIVE";
  avatar?: string | null;
  hotel_id: number;
}

export class User extends Model {
  public id!: number;
  public username!: string;
  public email!: string;
  public password!: string;
  public status!: "ACTIVE" | "INACTIVE";
  public avatar!: string | null;
  public hotel_id!: number;

  public Roles?: Role[];
  public Hotel?: Hotel;

  public async checkPassword(password: string): Promise<boolean> {
    if (!this.password) return false;
    return bcrypt.compare(password, this.password);
  }

  public toJSON(): Record<string, unknown> {
    const values = { ...this.get() } as Record<string, unknown>;
    delete values.password;
    return values;
  }
}

User.init(
  {
    username: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    password: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM("ACTIVE", "INACTIVE"),
      allowNull: false,
      defaultValue: "ACTIVE",
    },
    avatar: {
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
  },
  {
    tableName: "users",
    sequelize,
    timestamps: false,
    defaultScope: {
      attributes: { exclude: ["password"] },
    },
    scopes: {
      conPassword: {
        attributes: { exclude: [] },
      },
    },
    hooks: {
      beforeCreate: async (user: User) => {
        if (user.password) {
          user.password = await bcrypt.hash(user.password, 10);
        }
      },
      beforeUpdate: async (user: User) => {
        if (user.changed("password") && user.password) {
          user.password = await bcrypt.hash(user.password, 10);
        }
      },
    },
  },
);

User.hasMany(RoleUser, {
  foreignKey: "user_id",
  sourceKey: "id",
});
RoleUser.belongsTo(User, {
  foreignKey: "user_id",
  targetKey: "id",
});

User.belongsToMany(Role, {
  through: RoleUser,
  foreignKey: "user_id",
  otherKey: "role_id",
});
Role.belongsToMany(User, {
  through: RoleUser,
  foreignKey: "role_id",
  otherKey: "user_id",
});
