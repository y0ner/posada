import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { CREDENCIALES_DEMO } from '../../core/demo/demo.contrato';
import { AuthService } from '../../services/auth.service';
import { MODO_DEMO } from '../../shell/modo-demo.token';
import { UiCampo } from '../../ui';

type CredencialDemo = (typeof CREDENCIALES_DEMO)[number];

interface ErrorApiAcceso {
  error?: string;
  fields?: Record<string, string>;
}

/**
 * Pantalla de inicio de sesión de Posada con acceso rápido cuando el modo demo está activo.
 */
@Component({
  selector: 'app-acceso-page',
  standalone: true,
  imports: [ReactiveFormsModule, UiCampo],
  templateUrl: './acceso.page.html',
  styleUrl: './acceso.page.css'
})
export class AccesoPage {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly esDemo = inject(MODO_DEMO);
  protected readonly credencialesDemo = CREDENCIALES_DEMO;

  protected readonly loading = signal(false);
  protected readonly errorServidorEmail = signal<string | null>(null);
  protected readonly errorServidorPassword = signal<string | null>(null);
  protected readonly errorGeneral = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
  });

  protected readonly errorEmail = computed(() => {
    const servidor = this.errorServidorEmail();
    if (servidor) {
      return servidor;
    }
    const control = this.form.controls.email;
    if (!control.touched || control.valid) {
      return null;
    }
    if (control.hasError('required')) {
      return 'El correo electrónico es obligatorio.';
    }
    return 'Ingresa un correo electrónico válido.';
  });

  protected readonly errorPassword = computed(() => {
    const servidor = this.errorServidorPassword();
    if (servidor) {
      return servidor;
    }
    const control = this.form.controls.password;
    if (!control.touched || control.valid) {
      return null;
    }
    return 'La contraseña es obligatoria.';
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.limpiarErroresServidor();
    });
  }

  protected submit(): void {
    this.limpiarErroresServidor();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    const credenciales = this.form.getRawValue();

    this.authService.login(credenciales).subscribe({
      next: () => {
        this.loading.set(false);
        void this.router.navigate(['/hoy']);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.aplicarErrorServidor(err);
      }
    });
  }

  protected entrarConDemo(credencial: CredencialDemo): void {
    this.form.patchValue({
      email: credencial.email,
      password: credencial.password
    });
    this.submit();
  }

  private limpiarErroresServidor(): void {
    if (this.errorServidorEmail()) {
      this.errorServidorEmail.set(null);
    }
    if (this.errorServidorPassword()) {
      this.errorServidorPassword.set(null);
    }
    if (this.errorGeneral()) {
      this.errorGeneral.set(null);
    }
  }

  private aplicarErrorServidor(err: unknown): void {
    if (!(err instanceof HttpErrorResponse)) {
      this.errorGeneral.set('No fue posible iniciar sesión.');
      return;
    }

    const cuerpo = (err.error ?? null) as ErrorApiAcceso | null;
    const campoEmail = cuerpo?.fields?.['email'] ?? null;
    const campoPassword = cuerpo?.fields?.['password'] ?? null;

    if (campoEmail) {
      this.errorServidorEmail.set(campoEmail);
    }
    if (campoPassword) {
      this.errorServidorPassword.set(campoPassword);
    }

    if (!campoEmail && !campoPassword) {
      if (err.status === 0) {
        this.errorGeneral.set('No se pudo conectar con el servidor.');
      } else {
        this.errorGeneral.set(cuerpo?.error || 'Credenciales inválidas.');
      }
    }
  }
}
