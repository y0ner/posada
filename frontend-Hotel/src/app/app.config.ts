import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { providePrimeNG } from 'primeng/config';
import { ConfirmationService, MessageService } from 'primeng/api';

import { routes } from './app.routes';
import { interceptores } from './core/http/interceptores';
import { proveedoresDemo } from './core/demo/demo.providers';
import { PosadaPreset } from './tema/posada.preset';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideAnimationsAsync(),
    provideHttpClient(withInterceptors(interceptores)),
    providePrimeNG({ theme: { preset: PosadaPreset, options: { darkModeSelector: false } } }),
    ConfirmationService,
    MessageService,
    ...proveedoresDemo
  ]
};
