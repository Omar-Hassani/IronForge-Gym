import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Routes } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { DashboardLayoutComponent, DashboardNavItem } from '../../layouts/dashboard/dashboard-layout.component';
import { ChangePasswordComponent } from '../../shared/components/change-password.component';
import { DashHeaderComponent } from '../../shared/components/dashboard.components';

/** Admin account: password change (admins have no member/trainer profile). */
@Component({
  selector: 'app-admin-account',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, DashHeaderComponent, ChangePasswordComponent],
  template: `
    <app-dash-header [title]="'admin.nav.account' | translate" />
    <div class="max-w-lg"><app-change-password /></div>
  `,
})
export class AdminAccountPage {}

const NAV: DashboardNavItem[] = [
  { path: '/admin', key: 'admin.nav.dashboard', icon: 'dashboard', exact: true },
  { path: '/admin/members', key: 'admin.nav.members', icon: 'users' },
  { path: '/admin/trainers', key: 'admin.nav.trainers', icon: 'award' },
  { path: '/admin/subscriptions', key: 'admin.nav.subscriptions', icon: 'check-circle' },
  { path: '/admin/payments', key: 'admin.nav.payments', icon: 'credit-card' },
  { path: '/admin/plans', key: 'admin.nav.plans', icon: 'star' },
  { path: '/admin/programs', key: 'admin.nav.programs', icon: 'flame' },
  { path: '/admin/exercises', key: 'admin.nav.exercises', icon: 'dumbbell' },
  { path: '/admin/classes', key: 'admin.nav.classes', icon: 'calendar' },
  { path: '/admin/transformations', key: 'admin.nav.transformations', icon: 'trophy' },
  { path: '/admin/blog', key: 'admin.nav.blog', icon: 'file-text' },
  { path: '/admin/testimonials', key: 'admin.nav.testimonials', icon: 'quote' },
  { path: '/admin/messages', key: 'admin.nav.messages', icon: 'message' },
  { path: '/admin/account', key: 'admin.nav.account', icon: 'lock' },
];

const page = (key: string) => ({ seo: { title: key } });
/** Data for pages shared with the trainer area (member detail, plan editors). */
const shared = (key: string) => ({ ...page(key), isAdmin: true, plansBase: '/admin', membersPath: '/admin/members' });

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: DashboardLayoutComponent,
    providers: [provideCharts(withDefaultRegisterables())],
    data: { nav: NAV, areaKey: 'dashboard.admin', profilePath: '/admin/account' },
    children: [
      { path: '', data: page('admin.nav.dashboard'), loadComponent: () => import('./admin-dashboard.page').then((m) => m.AdminDashboardPage) },
      { path: 'members', data: page('admin.nav.members'), loadComponent: () => import('./admin-members.pages').then((m) => m.AdminMembersPage) },
      { path: 'members/:id', data: shared('admin.nav.members'), loadComponent: () => import('./admin-members.pages').then((m) => m.AdminMemberDetailPage) },
      { path: 'workout-plans/new', data: shared('trainer.plans.newWorkout'), loadComponent: () => import('../plan-editors/workout-plan-editor.page').then((m) => m.WorkoutPlanEditorPage) },
      { path: 'workout-plans/:id', data: shared('trainer.plans.editWorkout'), loadComponent: () => import('../plan-editors/workout-plan-editor.page').then((m) => m.WorkoutPlanEditorPage) },
      { path: 'nutrition-plans/new', data: shared('trainer.plans.newNutrition'), loadComponent: () => import('../plan-editors/nutrition-plan-editor.page').then((m) => m.NutritionPlanEditorPage) },
      { path: 'nutrition-plans/:id', data: shared('trainer.plans.editNutrition'), loadComponent: () => import('../plan-editors/nutrition-plan-editor.page').then((m) => m.NutritionPlanEditorPage) },
      { path: 'trainers', data: page('admin.nav.trainers'), loadComponent: () => import('./admin-trainers.page').then((m) => m.AdminTrainersPage) },
      { path: 'subscriptions', data: page('admin.nav.subscriptions'), loadComponent: () => import('./admin-billing.pages').then((m) => m.AdminSubscriptionsPage) },
      { path: 'payments', data: page('admin.nav.payments'), loadComponent: () => import('./admin-billing.pages').then((m) => m.AdminPaymentsPage) },
      { path: 'plans', data: page('admin.nav.plans'), loadComponent: () => import('./admin-catalog.pages').then((m) => m.AdminPlansPage) },
      { path: 'programs', data: page('admin.nav.programs'), loadComponent: () => import('./admin-catalog.pages').then((m) => m.AdminProgramsPage) },
      { path: 'exercises', data: page('admin.nav.exercises'), loadComponent: () => import('./admin-catalog.pages').then((m) => m.AdminExercisesPage) },
      { path: 'classes', data: page('admin.nav.classes'), loadComponent: () => import('./admin-catalog.pages').then((m) => m.AdminClassesPage) },
      { path: 'transformations', data: page('admin.nav.transformations'), loadComponent: () => import('./admin-content.pages').then((m) => m.AdminTransformationsPage) },
      { path: 'blog', data: page('admin.nav.blog'), loadComponent: () => import('./admin-content.pages').then((m) => m.AdminBlogPage) },
      { path: 'testimonials', data: page('admin.nav.testimonials'), loadComponent: () => import('./admin-content.pages').then((m) => m.AdminTestimonialsPage) },
      { path: 'messages', data: page('admin.nav.messages'), loadComponent: () => import('./admin-content.pages').then((m) => m.AdminMessagesPage) },
      { path: 'account', data: page('admin.nav.account'), component: AdminAccountPage },
      { path: '**', redirectTo: '' },
    ],
  },
];
