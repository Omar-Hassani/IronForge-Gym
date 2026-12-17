import { Routes } from '@angular/router';

const seo = (key: string) => ({ seo: { title: `seo.${key}.title`, description: `seo.${key}.description` } });

/** Public website pages — each page is its own lazy chunk. */
export const PUBLIC_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./home/home.page').then((m) => m.HomePage), data: seo('home') },
  { path: 'programs', loadComponent: () => import('./programs/programs.pages').then((m) => m.ProgramsPage), data: seo('programs') },
  { path: 'programs/:id', loadComponent: () => import('./programs/programs.pages').then((m) => m.ProgramDetailsPage) },
  { path: 'trainers', loadComponent: () => import('./trainers/trainers.pages').then((m) => m.TrainersPage), data: seo('trainers') },
  { path: 'trainers/:id', loadComponent: () => import('./trainers/trainers.pages').then((m) => m.TrainerDetailsPage) },
  { path: 'plans', loadComponent: () => import('./plans/plans.page').then((m) => m.PlansPage), data: seo('plans') },
  { path: 'schedule', loadComponent: () => import('./schedule/schedule.page').then((m) => m.SchedulePage), data: seo('schedule') },
  { path: 'transformations', loadComponent: () => import('./transformations/transformations.page').then((m) => m.TransformationsPage), data: seo('transformations') },
  { path: 'blog', loadComponent: () => import('./blog/blog.pages').then((m) => m.BlogPage), data: seo('blog') },
  { path: 'blog/:slug', loadComponent: () => import('./blog/blog.pages').then((m) => m.BlogPostPage) },
  { path: 'contact', loadComponent: () => import('./contact/contact.page').then((m) => m.ContactPage), data: seo('contact') },
];
