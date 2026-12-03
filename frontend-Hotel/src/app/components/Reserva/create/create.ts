import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Subject, Subscription, catchError, debounceTime, of, switchMap } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { CardModule } from 'primeng/card';
import { formatDateOnly } from '../../../core/utils/fecha';
import { ReservationService } from '../../../services/Reservation.service';
import { ClienteService } from '../../../services/Client.service';
import { RoomService } from '../../../services/Room.service';
import { ClientResponseI } from '../../../models/Client';
import { RoomResponseI } from '../../../models/Room';
import { ReservationQuoteResponseI } from '../../../models/Reservation';

@Component({
  selector: 'app-reservation-create',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    DatePickerModule,
    InputNumberModule,
    ToastModule,
    CardModule,
    RouterModule
  ],
  templateUrl: './create.html',
  styleUrl: './create.css',
  providers: [MessageService]
})
export class Create implements OnInit, OnDestroy {
  form: FormGroup;
  loading: boolean = false;
  calculatingQuote: boolean = false;
  clients: ClientResponseI[] = [];
  rooms: RoomResponseI[] = [];
  calculatedPrice: number = 0;
  quoteResult: ReservationQuoteResponseI | null = null;
  quoteError: string = '';

  private quoteTrigger$ = new Subject<void>();
  private subscription = new Subscription();

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private reservationService: ReservationService,
    private clientService: ClienteService,
    private roomService: RoomService,
    private messageService: MessageService
  ) {
    this.form = this.fb.group({
      client_id: [null, [Validators.required]],
      room_id: [null, [Validators.required]],
      start_date: [null, [Validators.required]],
      end_date: [null, [Validators.required]],
      number_of_guests: [1, [Validators.required, Validators.min(1)]],
      status: ['PENDING', []]
    });
  }

  ngOnInit(): void {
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
                number_of_guests: numberOfGuests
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

  loadClients(): void {
    this.clientService.getAllByHotel().subscribe({
      next: (data) => {
        this.clients = data;
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudieron cargar los clientes'
        });
      }
    });
  }

  loadRooms(): void {
    this.roomService.getAllByHotel().subscribe({
      next: (data) => {
        this.rooms = data;
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'No se pudieron cargar las habitaciones'
        });
      }
    });
  }

  private validateGuestCapacity(): void {
    const roomId = this.form.get('room_id')?.value;
    const numberOfGuests = this.form.get('number_of_guests')?.value;

    if (!roomId || !numberOfGuests) {
      return;
    }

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
        detail: 'Por favor complete todos los campos requeridos y verifique que las fechas sean válidas'
      });
      return;
    }

    const formData = this.form.value;
    if (formatDateOnly(formData.start_date) >= formatDateOnly(formData.end_date)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Fechas inválidas',
        detail: 'La fecha de salida debe ser posterior a la fecha de entrada'
      });
      return;
    }

    this.loading = true;
    this.reservationService
      .quote({
        room_id: formData.room_id,
        start_date: formData.start_date,
        end_date: formData.end_date,
        number_of_guests: formData.number_of_guests
      })
      .subscribe({
        next: (quote) => {
          this.quoteResult = quote;
          this.calculatedPrice = quote.room_amount;

          if (!quote.available) {
            const conflict =
              quote.conflicts && quote.conflicts.length > 0 ? quote.conflicts[0] : null;
            const conflictMsg = conflict
              ? `Conflicto con reserva #${conflict.id}: ${conflict.start_date} - ${conflict.end_date}`
              : 'La habitación no está disponible en las fechas seleccionadas';
            this.quoteError = conflictMsg;
            this.messageService.add({
              severity: 'error',
              summary: 'No disponible',
              detail: conflictMsg
            });
            this.loading = false;
            return;
          }

          this.reservationService.create(formData).subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Éxito',
                detail: 'Reserva creada correctamente'
              });
              setTimeout(() => {
                this.router.navigate(['/Reserva']);
              }, 1000);
            },
            error: (error) => {
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: error.error?.error || error.error?.message || 'Error al crear la reserva'
              });
              this.loading = false;
            }
          });
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err.error?.error || 'Error al cotizar la reserva'
          });
          this.loading = false;
        }
      });
  }

  cancelar(): void {
    this.router.navigate(['/Reserva']);
  }

  private markFormGroupTouched(): void {
    Object.values(this.form.controls).forEach((control) => {
      control.markAsTouched();
    });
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
}
