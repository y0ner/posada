import { Application } from "express";
import { ServiceController } from "../controllers/Service.Controller";
import { authMiddleware } from "../middleware/auth";

export class ServiceRoutes {
  public serviceController: ServiceController = new ServiceController();

  public routes(app: Application): void {
    app
      .route("/api/services")
      .get(authMiddleware, this.serviceController.getAllServices)
      .post(authMiddleware, this.serviceController.createService);

    app
      .route("/api/services/:id")
      .get(authMiddleware, this.serviceController.getServiceById)
      .patch(authMiddleware, this.serviceController.updateService)
      .delete(authMiddleware, this.serviceController.deleteService);
  }
}
