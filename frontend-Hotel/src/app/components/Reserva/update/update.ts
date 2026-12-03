import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, Subscription, catchError, debounceTime, of, switchMap } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { CommonModule } from '@angular/common';

import { formatDateOnly, parseDateOnly } from '../../../core/utils/fecha';
import { ClienteService } from '../../../services/Client.service';
import { RoomService } from '../../../services/Room.service';
import { ReservationService } from '../../../services/Reservation.service';
import { ClientResponseI } from '../../../models/Client';
import { RoomResponseI } from '../../../models/Room';
import { ReservationQuoteResponseI, ReservationUpdateI } from '../../../models/Reservation';

@Component({
  selector: 'app-update',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ToastModule,
    SelectModule,
    DatePickerModule,
    InputNumberModule,
    ButtonModule,
    CardModule
  ],
  templateUrl: './update.html',
  styleUrls: ['./update.css'],
  providers: [MessageService]
})
export class Update implements OnInit, OnDestroy {
  form!: FormGroup;
  clients: ClientResponseI[] = [];
  rooms: RoomResponseI[] = [];
  statuses: { label: string; value: string }[] = [
    { label: 'Pendiente', value: 'PENDING' },
    { label: 'Confirmada', value: 'CONFIRMED' },
    { label: 'Check-in', value: 'CHECKED_IN' },
    { label: 'Check-out', value: 'CHECKED_OUT' },
    { label: 'Cancelada', value: 'CANCELLED' }
  ];
  loading: boolean = false;
  calculatingQuote: boolean = false;
  reservationId!: number;
  calculatedPrice: number = 0;
  quoteResult: ReservationQuoteResponseI | null = null;
  quoteError: string = '';

  private quoteTrigger$ = new Subject<void>();
  private subscription = new Subscription();

  constructor(
    private fb: FormBuilder,
    private messageService: MessageService,
    private clientService: ClienteService,
    private roomService: RoomService,
    private reservationService: ReservationService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.reservationId = Number(this.route.snapshot.params['id']);
    this.initForm();
    this.loadClients();
    this.loadRooms();

    this.subscription.add(
      this.quoteTrigger$
        .pipe(
          debounceTime(150),
          switchMap(() => {
            const roomId = this.form.get('room_id')?.value;
            const startDate = this.form.get('start_date')?.value;
            const endDate = this.form.get('end_date')?.value;
            const numberOfGuests = this.form.get('number_of_guests')?.value || 1;

            if (!roomId || !startDate || !endDate) {
              this.calculatedPrice = 0;
              this.quoteResult = null;
              this.quoteError = '';
              return of(null);
            }

            if (formatDateOnly(startDate) >= formatDateOnly(endDate)) {
              this.calculatedPrice = 0;
              this.quoteResult = null;
              this.quoteError = 'La fecha de salida debe ser posterior a la fecha de entrada';
              return of(null);
            }

            this.calculatingQuote = true;
            this.quoteError = '';
            return this.reservationService
              .quote({
                room_id: roomId,
                start_date: startDate,
                end_date: endDate,
                number_of_guests: numberOfGuests,
                exclude_id: this.reservationId
              })
              .pipe(
                catchError((error) => {
                  this.calculatingQuote = false;
                  this.quoteResult = null;
                  this.calculatedPrice = 0;
                  this.quoteError =
                    error.error?.error || 'No se pudo calcular la cotización';
                  return of(null);
                })
              );
          })
        )
        .subscribe((quote) => {
          this.calculatingQuote = false;
          if (quote) {
            this.quoteResult = quote;
            this.calculatedPrice = quote.room_amount;
            if (quote.available) {
              this.quoteError = '';
            } else {
              const conflict =
                quote.conflicts && quote.conflicts.length > 0 ? quote.conflicts[0] : null;
              this.quoteError = conflict
                ? `Conflicto con reserva #${conflict.id}: ${conflict.start_date} - ${conflict.end_date}`
                : 'La habitación no está disponible en las fechas seleccionadas';
            }
          }
        })
    );

    this.reservationService.getById(this.reservationId).subscribe({
      next: (reservation) => {
        if (reservation.status !== 'PENDING' && reservation.status !== 'CONFIRMED') {
          this.messageService.add({
            severity: 'error',
            summary: 'Operación no permitida',
            detail: 'Solo se pueden editar reservas pendientes o confirmadas.'
          });
          setTimeout(() => {
            this.router.navigate(['/Reserva']);
          }, 2000);
          return;
        }

        this.form.patchValue(
          {
            client_id: reservation.client_id,
            room_id: reservation.room_id,
            start_date: parseDateOnly(reservation.start_date),
            end_date: parseDateOnly(reservation.end_date),
            number_of_guests: reservation.number_of_guests,
            status: reservation.status
          },
          { emitEvent: false }
        );
        this.calculatedPrice = reservation.room_amount;
        this.quoteTrigger$.next();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudo cargar la reserva'
        });
        this.router.navigate(['/Reserva']);
      }
    });

    this.subscription.add(
      this.form.get('start_date')?.valueChanges.subscribe(() => this.quoteTrigger$.next())
    );
    this.subscription.add(
      this.form.get('end_date')?.valueChanges.subscribe(() => this.quoteTrigger$.next())
    );
    this.subscription.add(
      this.form.get('room_id')?.valueChanges.subscribe(() => {
        this.validateGuestCapacity();
        this.quoteTrigger$.next();
      })
    );
    this.subscription.add(
      this.form.get('number_of_guests')?.valueChanges.subscribe(() => {
        this.validateGuestCapacity();
        this.quoteTrigger$.next();
      })
    );
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }

  initForm(): void {
    this.form = this.fb.group({
      client_id: [null, Validators.required],
      room_id: [null, Validators.required],
      start_date: [null, Validators.required],
      end_date: [null, Validators.required],
      number_of_guests: [1, [Validators.required, Validators.min(1)]],
      status: [{ value: 'PENDING', disabled: true }]
    });
  }

  loadClients(): void {
    this.clientService.getAllByHotel().subscribe({
      next: (data) => {
        this.clients = data;
      },
      error: (error) => this.handleError('cargar los clientes', error)
    });
  }

  loadRooms(): void {
    this.roomService.getAllByHotel().subscribe({
      next: (data) => {
        this.rooms = data;
      },
      error: (error) => this.handleError('cargar las habitaciones', error)
    });
  }

  private validateGuestCapacity(): void {
    const roomId = this.form.get('room_id')?.value;
    const numberOfGuests = this.form.get('number_of_guests')?.value;

    if (!roomId || !numberOfGuests) return;

    const maxCapacity = this.getRoomCapacity();
    if (maxCapacity > 0 && numberOfGuests > maxCapacity) {
      this.messageService.add({
        severity: 'error',
        summary: 'Capacidad excedida',
        detail: `La habitación tiene capacidad máxima para ${maxCapacity} huéspedes`
      });
      this.form.patchValue({ number_of_guests: maxCapacity }, { emitEvent: false });
    }
  }

  submit(): void {
    if (!this.form.valid) {
      this.markFormGroupTouched();
      this.messageService.add({
        severity: 'warn',
        summary: 'Advertencia',
        detail: 'Por favor complete todos los campos requeridos'
      });
      return;
    }

    const rawValue = this.form.getRawValue();
    if (formatDateOnly(rawValue.start_date) >= formatDateOnly(rawValue.end_date)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Fechas inválidas',
        detail: 'La fecha de salida debe ser posterior a la fecha de entrada'
      });
      return;
    }

    const payload: ReservationUpdateI = {
      client_id: rawValue.client_id,
      room_id: rawValue.room_id,
      start_date: rawValue.start_date,
      end_date: rawValue.end_date,
      number_of_guests: rawValue.number_of_guests
    };

    this.loading = true;
    this.reservationService
      .quote({
        room_id: rawValue.room_id,
        start_date: rawValue.start_date,
        end_date: rawValue.end_date,
        number_of_guests: rawValue.number_of_guests,
        exclude_id: this.reservationId
      })
      .subscribe({
        next: (quote) => {
          if (!quote.available) {
            this.messageService.add({
              severity: 'error',
              summary: 'No disponible',
              detail: 'La habitación no está disponible en las fechas seleccionadas'
            });
            this.loading = false;
            return;
          }

          this.reservationService.update(this.reservationId, payload).subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Éxito',
                detail: 'Reserva actualizada correctamente'
              });
              setTimeout(() => this.router.navigate(['/Reserva']), 1000);
            },
            error: (error) => {
              this.handleError('actualizar la reserva', error);
              this.loading = false;
            }
          });
        },
        error: (err) => {
          this.handleError('verificar la disponibilidad', err);
          this.loading = false;
        }
      });
  }

  private markFormGroupTouched(): void {
    Object.values(this.form.controls).forEach((control) => control.markAsTouched());
  }

  getFieldError(fieldName: string): string {
    const field = this.form.get(fieldName);
    if (field?.touched && field.errors) {
      if (field.errors['required']) return 'El campo es requerido.';
      if (field.errors['min']) return `El valor mínimo es ${field.errors['min'].min}.`;
    }
    return '';
  }

  getRoomCapacity(): number {
    const roomId = this.form.get('room_id')?.value;
    if (!roomId) return 0;
    const room = this.rooms.find((r) => r.id === roomId);
    if (!room) return 0;
    return room.roomtype ? Math.min(room.capacity, room.roomtype.max_people) : room.capacity;
  }

  handleError(action: string, error?: any): void {
    const detail = error?.error?.error || `Error al ${action}`;
    this.messageService.add({ severity: 'error', summary: 'Error', detail });
  }

  cancelar(): void {
    this.router.navigate(['/Reserva']);
  }
}
