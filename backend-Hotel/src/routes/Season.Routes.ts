import { Application } from "express";
import { SeasonController } from "../controllers/Season.Controller";
import { authMiddleware } from "../middleware/auth";

export class SeasonRoutes {
  public seasonController: SeasonController = new SeasonController();

  public routes(app: Application): void {
    app
      .route("/api/seasons")
      .get(authMiddleware, this.seasonController.getAllSeasons)
      .post(authMiddleware, this.seasonController.createSeason);

    app
      .route("/api/seasons/:id")
      .get(authMiddleware, this.seasonController.getSeasonById)
      .patch(authMiddleware, this.seasonController.updateSeason)
      .delete(authMiddleware, this.seasonController.deleteSeason);
  }
}
