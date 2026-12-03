import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { forkJoin } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { PickListModule } from 'primeng/picklist';
import { ToastModule } from 'primeng/toast';
import { ReservationServiceService } from '../../../services/ReservationService.service';
import { ServiceService } from '../../../services/Service.service';
import { ReservationService } from '../../../services/Reservation.service';
import { ServiceResponseI } from '../../../models/Service';
import { ReservationServiceResponseI } from '../../../models/ReservationService';

@Component({
  selector: 'app-reservation-service-manage',
  standalone: true,
  imports: [
    CommonModule,
    ButtonModule,
    CardModule,
    PickListModule,
    ToastModule
  ],
  templateUrl: './manage.html',
  styleUrls: ['./manage.css'],
  providers: [MessageService]
})
export class Manage implements OnInit {
  loading = true;
  reservationId!: number;
  reservationStatus: string = '';
  isPaid: boolean = false;

  allServices: ServiceResponseI[] = [];
  sourceServices: ServiceResponseI[] = [];
  targetServices: ServiceResponseI[] = [];

  private targetReservationServiceIds = new Map<number, number>();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private reservationServiceService: ReservationServiceService,
    private serviceService: ServiceService,
    private reservationService: ReservationService,
    private messageService: MessageService
  ) {}

  ngOnInit(): void {
    this.reservationId = Number(this.route.snapshot.paramMap.get('id'));
    if (this.reservationId) {
      this.loadData();
    }
  }

  loadData(): void {
    this.loading = true;
    forkJoin({
      reservation: this.reservationService.getById(this.reservationId),
      allServices: this.serviceService.getAll(),
      assignedReservationServices: this.reservationServiceService.getServicesByReservation(
        this.reservationId
      )
    }).subscribe({
      next: ({ reservation, allServices, assignedReservationServices }) => {
        this.reservationStatus = reservation.status;
        this.isPaid =
          reservation.status === 'CANCELLED' ||
          reservation.status === 'CHECKED_OUT';

        if (this.isPaid) {
          this.messageService.add({
            severity: 'warn',
            summary: 'Servicios bloqueados',
            detail: 'No se pueden agregar o eliminar servicios en una reserva cancelada o con check-out.'
          });
        }

        this.allServices = allServices;

        const assignedServiceIds = new Set<number>();
        this.targetReservationServiceIds.clear();

        this.targetServices = assignedReservationServices
          .map((rs: ReservationServiceResponseI) => {
            const service = this.allServices.find((s) => s.id === rs.service_id);
            assignedServiceIds.add(rs.service_id);
            this.targetReservationServiceIds.set(rs.service_id, rs.id);
            return service;
          })
          .filter((s?: ServiceResponseI): s is ServiceResponseI => !!s);

        this.sourceServices = this.allServices.filter((s) => !assignedServiceIds.has(s.id!));

        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudieron cargar los datos'
        });
      }
    });
  }

  onMoveToTarget(event: { items: ServiceResponseI[] }): void {
    if (this.isPaid) {
      this.messageService.add({
        severity: 'error',
        summary: 'Operación no permitida',
        detail: 'No se pueden agregar servicios a esta reserva.'
      });
      return;
    }

    event.items.forEach((service) => {
      this.reservationServiceService
        .addServiceToReservation(this.reservationId, service.id!, 1)
        .subscribe({
          next: (createdRs) => {
            this.targetReservationServiceIds.set(service.id!, createdRs.id);
            this.messageService.add({
              severity: 'success',
              summary: 'Éxito',
              detail: `Servicio '${service.name}' añadido.`
            });
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err.error?.error || `No se pudo añadir el servicio '${service.name}'.`
            });
            this.sourceServices.push(service);
            this.targetServices = this.targetServices.filter((s) => s.id !== service.id);
          }
        });
    });
  }

  onMoveToSource(event: { items: ServiceResponseI[] }): void {
    if (this.isPaid) {
      this.messageService.add({
        severity: 'error',
        summary: 'Operación no permitida',
        detail: 'No se pueden eliminar servicios de esta reserva.'
      });
      return;
    }

    event.items.forEach((service) => {
      const reservationServiceId = this.targetReservationServiceIds.get(service.id!);
      if (reservationServiceId) {
        this.reservationServiceService
          .removeServiceFromReservation(this.reservationId, reservationServiceId)
          .subscribe({
            next: () => {
              this.targetReservationServiceIds.delete(service.id!);
              this.messageService.add({
                severity: 'success',
                summary: 'Éxito',
                detail: `Servicio '${service.name}' eliminado.`
              });
            },
            error: (err) => {
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: err.error?.error || `No se pudo eliminar el servicio '${service.name}'.`
              });
              this.targetServices.push(service);
              this.sourceServices = this.sourceServices.filter((s) => s.id !== service.id);
            }
          });
      }
    });
  }

  done(): void {
    this.router.navigate(['/Reserva']);
  }
}
