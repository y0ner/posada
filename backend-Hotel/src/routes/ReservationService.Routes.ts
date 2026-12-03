import { Application } from "express";
import { ReservationServiceController } from "../controllers/ReservationService.Controller";
import { authMiddleware } from "../middleware/auth";

export class ReservationServiceRoutes {
  public reservationserviceController: ReservationServiceController =
    new ReservationServiceController();

  public routes(app: Application): void {
    app
      .route("/api/reservations/:id/services")
      .get(authMiddleware, this.reservationserviceController.getServicesByReservation)
      .post(authMiddleware, this.reservationserviceController.createReservationService);

    app
      .route("/api/reservations/:id/services/:itemId")
      .delete(authMiddleware, this.reservationserviceController.deleteReservationService);
  }
}
