import { Component } from '@angular/core';
import { UiEncabezadoPagina, UiVacio } from '../../ui';

/**
 * Esqueleto del módulo de Usuarios (gestión de cuentas y roles para administración).
 */
@Component({
  selector: 'app-usuarios-page',
  standalone: true,
  imports: [UiEncabezadoPagina, UiVacio],
  template: `
    <ui-encabezado-pagina titulo="Usuarios" />
    <ui-vacio mensaje="Este módulo se está construyendo" />
  `
})
export class UsuariosPage {}
