import { Component, DestroyRef, OnInit, computed, inject } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ConfirmationService, MenuItem } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { Menu } from 'primeng/menu';
import { Toast } from 'primeng/toast';
import { catchError, of } from 'rxjs';
import { REINICIO_DEMO } from '../core/demo/demo.contrato';
import { formatDateOnly } from '../core/utils/fecha';
import { HotelResponseI } from '../models/Hotel';
import { AuthService } from '../services/auth.service';
import { HotelService } from '../services/Hotel.service';
import { HotelContextService } from '../services/hotel-context.service';
import { FechaLargaPipe } from '../ui/pipes/fecha.pipe';
import { MODO_DEMO } from './modo-demo.token';

interface EnlaceNavegacion {
  ruta: string;
  etiqueta: string;
  icono: string;
}

const ENLACES_PRINCIPALES: readonly EnlaceNavegacion[] = [
  { ruta: '/hoy', etiqueta: 'Hoy', icono: 'pi-home' },
  { ruta: '/reservas', etiqueta: 'Reservas', icono: 'pi-calendar' },
  { ruta: '/habitaciones', etiqueta: 'Habitaciones', icono: 'pi-key' },
  { ruta: '/huespedes', etiqueta: 'Huéspedes', icono: 'pi-users' },
  { ruta: '/facturacion', etiqueta: 'Facturación', icono: 'pi-receipt' }
];

const ENLACES_ADMIN: readonly EnlaceNavegacion[] = [
  { ruta: '/catalogo', etiqueta: 'Catálogo', icono: 'pi-tags' },
  { ruta: '/usuarios', etiqueta: 'Usuarios', icono: 'pi-shield' }
];

/**
 * Carcasa principal de Posada ("Tablero de llaves"): barra superior nogal,
 * franja de modo demo opcional, riel lateral (y menú inferior móvil), área principal y pie.
 */
@Component({
  selector: 'app-carcasa',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    FormsModule,
    ConfirmDialog,
    Menu,
    Toast,
    FechaLargaPipe
  ],
  templateUrl: './carcasa.component.html',
  styleUrl: './carcasa.component.css'
})
export class CarcasaComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly hotelContextService = inject(HotelContextService);
  private readonly hotelService = inject(HotelService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reinicioDemo = inject(REINICIO_DEMO, { optional: true });

  protected readonly esDemo = inject(MODO_DEMO);
  protected readonly hoy = formatDateOnly(new Date());
  protected readonly enlacesPrincipales = ENLACES_PRINCIPALES;
  protected readonly enlacesAdmin = ENLACES_ADMIN;

  private readonly usuario = toSignal(this.authService.currentUser$, {
    initialValue: this.authService.getCurrentUser()
  });
  private readonly hotelContextoId = toSignal(this.hotelContextService.getCurrentHotel$(), {
    initialValue: this.hotelContextService.getCurrentHotelId()
  });
  protected readonly hoteles = toSignal(this.hotelService.Hotel$, {
    initialValue: [] as HotelResponseI[]
  });

  protected readonly esAdmin = computed(
    () => this.usuario()?.roles?.includes('admin') ?? this.authService.hasRole('admin')
  );

  protected readonly nombreUsuario = computed(() => this.usuario()?.username ?? 'Recepción');

  protected readonly etiquetaRol = computed(() =>
    this.esAdmin() ? 'Administrador' : 'Recepción'
  );

  protected readonly hotelActivoId = computed<number | null>(() => {
    const idActual = this.hotelContextoId();
    if (idActual !== null) {
      return idActual;
    }
    return this.usuario()?.hotel_id ?? this.hoteles()[0]?.id ?? null;
  });

  protected readonly hotelActivo = computed<HotelResponseI | null>(() => {
    const lista = this.hoteles();
    const id = this.hotelActivoId();
    if (id !== null) {
      const encontrado = lista.find((hotel) => hotel.id === id);
      if (encontrado) {
        return encontrado;
      }
    }
    return lista[0] ?? null;
  });

  protected readonly hotelActivoNombre = computed(
    () => this.hotelActivo()?.name ?? this.usuario()?.hotel?.name ?? 'Posada'
  );

  protected readonly hotelActivoCiudad = computed(() => this.hotelActivo()?.city ?? '');

  protected readonly elementosMenuUsuario = computed<MenuItem[]>(() => {
    const items: MenuItem[] = [];

    if (this.esAdmin() && this.hoteles().length > 0) {
      const activoId = this.hotelActivoId();
      items.push(
        {
          label: 'Hotel activo',
          items: this.hoteles().map((hotel) => ({
            label: hotel.name,
            icon: hotel.id === activoId ? 'pi pi-check' : 'pi pi-building',
            command: () => {
              if (hotel.id !== undefined) {
                this.cambiarHotel(hotel.id);
              }
            }
          }))
        },
        { separator: true }
      );
    }

    if (this.esAdmin()) {
      items.push(
        {
          label: 'Administración',
          items: ENLACES_ADMIN.map((enlace) => ({
            label: enlace.etiqueta,
            icon: `pi ${enlace.icono}`,
            routerLink: enlace.ruta
          }))
        },
        { separator: true }
      );
    }

    const cerrarSesionItem: MenuItem = {
      label: 'Cerrar sesión',
      icon: 'pi pi-sign-out',
      command: () => this.cerrarSesion()
    };

    // PrimeNG p-menu omite las acciones raíz si existe alguna sección con items
    if (items.length > 0) {
      items.push({
        label: 'Sesión',
        items: [cerrarSesionItem]
      });
    } else {
      items.push(cerrarSesionItem);
    }

    return items;
  });

  ngOnInit(): void {
    this.hotelService
      .getAll()
      .pipe(
        catchError(() => of([] as HotelResponseI[])),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((lista) => {
        if (this.hotelContextService.getCurrentHotelId() === null && lista[0]?.id !== undefined) {
          this.hotelContextService.setCurrentHotelId(lista[0].id);
        }
      });
  }

  protected cambiarHotel(hotelId: number | string | null): void {
    if (hotelId === null || hotelId === '') {
      return;
    }
    const idNumerico = Number(hotelId);
    if (!Number.isNaN(idNumerico)) {
      this.hotelContextService.setCurrentHotelId(idNumerico);
    }
  }

  protected confirmarReinicioDemo(): void {
    this.confirmationService.confirm({
      header: 'Reiniciar demo',
      message:
        'Se borrarán los cambios guardados en este navegador y se restaurarán los datos iniciales de ejemplo.',
      icon: 'pi pi-refresh',
      acceptLabel: 'Reiniciar',
      rejectLabel: 'Cancelar',
      acceptButtonProps: { severity: 'primary' },
      rejectButtonProps: { severity: 'secondary', outlined: true },
      accept: () => {
        this.reinicioDemo?.reiniciar();
      }
    });
  }

  protected cerrarSesion(): void {
    this.authService.logout().subscribe({
      complete: () => {
        void this.router.navigate(['/login']);
      }
    });
  }
}
