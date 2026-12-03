import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiEncabezadoPagina, UiPanel, UiVacio } from '../ui';

/**
 * Página mostrada cuando la ruta solicitada no existe dentro de Posada.
 */
@Component({
  selector: 'app-no-encontrada',
  standalone: true,
  imports: [RouterLink, UiEncabezadoPagina, UiPanel, UiVacio],
  template: `
    <ui-encabezado-pagina titulo="Página no encontrada">
      <a acciones routerLink="/hoy" class="btn btn--secundario">
        <i class="pi pi-home" aria-hidden="true"></i>
        <span>Ir a Hoy</span>
      </a>
    </ui-encabezado-pagina>

    <ui-panel titulo="Ruta desconocida" icono="pi-compass">
      <ui-vacio
        icono="pi-compass"
        mensaje="La dirección que buscas no existe o fue movida. Vuelve al tablero principal."
      />
    </ui-panel>
  `
})
export class NoEncontradaPage {}
