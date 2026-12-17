import { Routes } from '@angular/router';
import { guestGuard } from '../../core/guards/auth.guards';

export const AUTH_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  {
    path: 'login', canMatch: [guestGuard], data: { seo: { title: 'seo.login.title' } },
    loadComponent: () => import('./auth.pages').then((m) => m.LoginPage),
  },
  {
    path: 'register', canMatch: [guestGuard], data: { seo: { title: 'seo.register.title' } },
    loadComponent: () => import('./auth.pages').then((m) => m.RegisterPage),
  },
  {
    path: 'forgot-password', data: { seo: { title: 'seo.forgot.title' } },
    loadComponent: () => import('./auth.pages').then((m) => m.ForgotPasswordPage),
  },
  {
    path: 'reset-password', data: { seo: { title: 'seo.reset.title' } },
    loadComponent: () => import('./auth.pages').then((m) => m.ResetPasswordPage),
  },
];
