import { Application } from "express";
import { RoomController } from "../controllers/Room.Controller";
import { authMiddleware } from "../middleware/auth";

export class RoomRoutes {
  public roomController: RoomController = new RoomController();

  public routes(app: Application): void {
    app
      .route("/api/rooms")
      .get(authMiddleware, this.roomController.getAllRooms)
      .post(authMiddleware, this.roomController.createRoom);

    app
      .route("/api/rooms/:id")
      .get(authMiddleware, this.roomController.getRoomById)
      .patch(authMiddleware, this.roomController.updateRoom)
      .delete(authMiddleware, this.roomController.deleteRoom);
  }
}
