import { Application } from "express";
import { RoleController } from "../../controllers/authorization/role.controller";
import { authMiddleware } from "../../middleware/auth";

export class RoleRoutes {
  public roleController: RoleController = new RoleController();

  public routes(app: Application): void {
    app.route("/api/roles")
      .get(authMiddleware, this.roleController.getAllRoles);
  }
}
