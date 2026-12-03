import { Application } from "express";
import { RateController } from "../controllers/Rate.Controller";
import { authMiddleware } from "../middleware/auth";

export class RateRoutes {
  public rateController: RateController = new RateController();

  public routes(app: Application): void {
    app
      .route("/api/rates")
      .get(authMiddleware, this.rateController.getAllRates)
      .post(authMiddleware, this.rateController.createRate);

    app
      .route("/api/rates/:id")
      .get(authMiddleware, this.rateController.getRateById)
      .patch(authMiddleware, this.rateController.updateRate)
      .delete(authMiddleware, this.rateController.deleteRate);
  }
}
