import { Request, Response } from "express";
import { Role } from "../../models/authorization/Role";

export class RoleController {
  public async getAllRoles(req: Request, res: Response): Promise<void> {
    const isActive = req.query.status === "INACTIVE" ? "INACTIVE" : "ACTIVE";
    const roles = await Role.findAll({
      where: { is_active: isActive },
      attributes: ["id", "name", "is_active"],
      order: [["id", "ASC"]],
    });

    res.status(200).json(roles);
  }
}
