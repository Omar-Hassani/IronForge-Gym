import { Routes } from '@angular/router';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { DashboardLayoutComponent, DashboardNavItem } from '../../layouts/dashboard/dashboard-layout.component';

const NAV: DashboardNavItem[] = [
  { path: '/member', key: 'member.nav.overview', icon: 'dashboard', exact: true },
  { path: '/member/subscription', key: 'member.nav.subscription', icon: 'award' },
  { path: '/member/workout', key: 'member.nav.workout', icon: 'dumbbell' },
  { path: '/member/nutrition', key: 'member.nav.nutrition', icon: 'apple' },
  { path: '/member/classes', key: 'member.nav.classes', icon: 'calendar' },
  { path: '/member/progress', key: 'member.nav.progress', icon: 'trending-up' },
  { path: '/member/payments', key: 'member.nav.payments', icon: 'credit-card' },
  { path: '/member/profile', key: 'member.nav.profile', icon: 'user' },
];

const title = (key: string) => ({ seo: { title: key } });

export const MEMBER_ROUTES: Routes = [
  {
    path: '',
    component: DashboardLayoutComponent,
    providers: [provideCharts(withDefaultRegisterables())],
    data: { nav: NAV, areaKey: 'dashboard.member', profilePath: '/member/profile' },
    children: [
      { path: '', data: title('member.nav.overview'), loadComponent: () => import('./member-overview.page').then((m) => m.MemberOverviewPage) },
      { path: 'subscription', data: title('member.nav.subscription'), loadComponent: () => import('./member-subscription.page').then((m) => m.MemberSubscriptionPage) },
      { path: 'workout', data: title('member.nav.workout'), loadComponent: () => import('./member-plans.pages').then((m) => m.MemberWorkoutPage) },
      { path: 'nutrition', data: title('member.nav.nutrition'), loadComponent: () => import('./member-plans.pages').then((m) => m.MemberNutritionPage) },
      { path: 'classes', data: title('member.nav.classes'), loadComponent: () => import('./member-classes.page').then((m) => m.MemberClassesPage) },
      { path: 'progress', data: title('member.nav.progress'), loadComponent: () => import('./member-progress.page').then((m) => m.MemberProgressPage) },
      { path: 'payments', data: title('member.nav.payments'), loadComponent: () => import('./member-account.pages').then((m) => m.MemberPaymentsPage) },
      { path: 'profile', data: title('member.nav.profile'), loadComponent: () => import('./member-account.pages').then((m) => m.MemberProfilePage) },
      { path: '**', redirectTo: '' },
    ],
  },
];
