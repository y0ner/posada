import { Application } from "express";
import { CheckinController } from "../controllers/Checkin.Controller";
import { authMiddleware } from "../middleware/auth";

export class CheckinRoutes {
  public checkinController: CheckinController = new CheckinController();

  public routes(app: Application): void {
    app
      .route("/api/checkins")
      .get(authMiddleware, this.checkinController.getAllCheckins);
  }
}
