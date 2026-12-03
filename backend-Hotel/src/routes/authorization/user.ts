import { Application } from "express";
import { UserController } from "../../controllers/authorization/user.controller";
import { authMiddleware } from "../../middleware/auth";

export class UserRoutes {
  public userController: UserController = new UserController();

  public routes(app: Application): void {
    app.route("/api/users")
      .get(authMiddleware, this.userController.getAllUsers)
      .post(authMiddleware, this.userController.createUser);

    app.route("/api/users/:id")
      .get(authMiddleware, this.userController.getUserById)
      .patch(authMiddleware, this.userController.updateUser)
      .delete(authMiddleware, this.userController.deleteUser);
  }
}
