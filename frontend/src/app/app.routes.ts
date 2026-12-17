import { Routes } from '@angular/router';
import { roleGuard } from './core/guards/auth.guards';
import { PublicLayoutComponent } from './layouts/public/public-layout.component';

export const routes: Routes = [
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
      { path: '', loadChildren: () => import('./features/public/public.routes').then((m) => m.PUBLIC_ROUTES) },
      { path: 'auth', loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES) },
    ],
  },

  // Role areas (lazy, guarded with CanMatch so other roles never download them).
  { path: 'member', canMatch: [roleGuard('Member')], loadChildren: () => import('./features/member/member.routes').then((m) => m.MEMBER_ROUTES) },
  { path: 'trainer', canMatch: [roleGuard('Trainer')], loadChildren: () => import('./features/trainer/trainer.routes').then((m) => m.TRAINER_ROUTES) },
  { path: 'admin', canMatch: [roleGuard('Admin')], loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES) },

  {
    path: '**',
    component: PublicLayoutComponent,
    children: [
      {
        path: '',
        data: { seo: { title: 'notFound.title' } },
        loadComponent: () => import('./features/public/not-found.page').then((m) => m.NotFoundPage),
      },
    ],
  },
];
