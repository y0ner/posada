import { HttpInterceptorFn } from '@angular/common/http';
import { authInterceptor } from './auth.interceptor';
import { demoInterceptor } from '../demo/demo.interceptor';

export const interceptores: HttpInterceptorFn[] = [authInterceptor, demoInterceptor];
