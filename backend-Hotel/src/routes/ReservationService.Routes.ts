import { Application } from "express";
import { ReservationServiceController } from "../controllers/ReservationService.Controller";
import { authMiddleware } from "../middleware/auth";

export class ReservationServiceRoutes {
  public reservationserviceController: ReservationServiceController = new ReservationServiceController();

  public routes(app: Application): void {
    // Get all services for a specific reservation
    app.route("/api/reservations/:reservationId/services")
      .get(authMiddleware, this.reservationserviceController.getServicesByReservation);

    // Add a service to a reservation
    app.route("/api/reservations/:reservationId/services")
      .post(authMiddleware, this.reservationserviceController.createReservationService);

    // Delete a service from a reservation
    app.route("/api/reservations/:reservationId/services/:reservationServiceId")
      .delete(authMiddleware, this.reservationserviceController.deleteReservationService);
  }
}
