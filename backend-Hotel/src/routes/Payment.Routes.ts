import { Application } from "express";
import { PaymentController } from "../controllers/Payment.Controller";
import { authMiddleware } from "../middleware/auth";

export class PaymentRoutes {
  public paymentController: PaymentController = new PaymentController();

  public routes(app: Application): void {
    app
      .route("/api/payments")
      .get(authMiddleware, this.paymentController.getAllPayments)
      .post(authMiddleware, this.paymentController.createPayment);

    app
      .route("/api/payments/:id")
      .get(authMiddleware, this.paymentController.getPaymentById);

    app
      .route("/api/payments/:id/void")
      .post(authMiddleware, this.paymentController.voidPayment);
  }
}
