import { Application } from "express";
import { RoomTypeController } from "../controllers/RoomType.Controller";
import { authMiddleware } from "../middleware/auth";

export class RoomTypeRoutes {
  public roomtypeController: RoomTypeController = new RoomTypeController();

  public routes(app: Application): void {
    app
      .route("/api/room-types")
      .get(authMiddleware, this.roomtypeController.getAllRoomTypes)
      .post(authMiddleware, this.roomtypeController.createRoomType);

    app
      .route("/api/room-types/:id")
      .get(authMiddleware, this.roomtypeController.getRoomTypeById)
      .patch(authMiddleware, this.roomtypeController.updateRoomType)
      .delete(authMiddleware, this.roomtypeController.deleteRoomType);
  }
}
