import { Application } from "express";
import { CheckoutController } from "../controllers/Checkout.Controller";
import { authMiddleware } from "../middleware/auth";

export class CheckoutRoutes {
  public checkoutController: CheckoutController = new CheckoutController();

  public routes(app: Application): void {
    app
      .route("/api/checkouts")
      .get(authMiddleware, this.checkoutController.getAllCheckouts);
  }
}
