import { Routes } from '@angular/router';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { DashboardLayoutComponent, DashboardNavItem } from '../../layouts/dashboard/dashboard-layout.component';

const NAV: DashboardNavItem[] = [
  { path: '/trainer', key: 'trainer.nav.overview', icon: 'dashboard', exact: true },
  { path: '/trainer/members', key: 'trainer.nav.members', icon: 'users' },
  { path: '/trainer/schedule', key: 'trainer.nav.schedule', icon: 'calendar' },
  { path: '/trainer/profile', key: 'trainer.nav.profile', icon: 'user' },
];

const title = (key: string) => ({ seo: { title: key }, membersPath: '/trainer/members' });

export const TRAINER_ROUTES: Routes = [
  {
    path: '',
    component: DashboardLayoutComponent,
    providers: [provideCharts(withDefaultRegisterables())],
    data: { nav: NAV, areaKey: 'dashboard.trainer', profilePath: '/trainer/profile' },
    children: [
      { path: '', data: title('trainer.nav.overview'), loadComponent: () => import('./trainer-overview.page').then((m) => m.TrainerOverviewPage) },
      { path: 'members', data: title('trainer.nav.members'), loadComponent: () => import('./trainer-members.pages').then((m) => m.TrainerMembersPage) },
      { path: 'members/:id', data: title('trainer.nav.members'), loadComponent: () => import('./trainer-members.pages').then((m) => m.TrainerMemberDetailPage) },
      { path: 'workout-plans/new', data: title('trainer.plans.newWorkout'), loadComponent: () => import('../plan-editors/workout-plan-editor.page').then((m) => m.WorkoutPlanEditorPage) },
      { path: 'workout-plans/:id', data: title('trainer.plans.editWorkout'), loadComponent: () => import('../plan-editors/workout-plan-editor.page').then((m) => m.WorkoutPlanEditorPage) },
      { path: 'nutrition-plans/new', data: title('trainer.plans.newNutrition'), loadComponent: () => import('../plan-editors/nutrition-plan-editor.page').then((m) => m.NutritionPlanEditorPage) },
      { path: 'nutrition-plans/:id', data: title('trainer.plans.editNutrition'), loadComponent: () => import('../plan-editors/nutrition-plan-editor.page').then((m) => m.NutritionPlanEditorPage) },
      { path: 'schedule', data: title('trainer.nav.schedule'), loadComponent: () => import('./trainer-schedule.page').then((m) => m.TrainerSchedulePage) },
      { path: 'profile', data: title('trainer.nav.profile'), loadComponent: () => import('./trainer-profile.page').then((m) => m.TrainerProfilePage) },
      { path: '**', redirectTo: '' },
    ],
  },
];
