import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ChartData, ChartOptions } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { AdminApiService, AdminDashboard, MonthlyValue } from '../../core/services/admin-api.service';
import { LanguageService } from '../../core/services/language.service';
import { DashHeaderComponent, StatCardComponent } from '../../shared/components/dashboard.components';
import { IconComponent } from '../../shared/components/icon.component';
import { SpinnerComponent } from '../../shared/components/ui.components';
import { LocalDatePipe, MoneyPipe } from '../../shared/pipes/format.pipes';

const PALETTE = ['#e11d2e', '#ff6a00', '#38bdf8', '#a78bfa', '#34d399', '#f472b6'];

@Component({
  selector: 'app-admin-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, BaseChartDirective, IconComponent, DashHeaderComponent, StatCardComponent, SpinnerComponent, LocalDatePipe, MoneyPipe],
  template: `
    <app-dash-header [title]="'admin.nav.dashboard' | translate" [subtitle]="'admin.dashboard.subtitle' | translate" />

    @if (data() === null) {
      <app-spinner />
    } @else {
      @let d = data()!;
      <div class="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <app-stat-card [label]="'admin.dashboard.activeMembers' | translate" icon="users" [value]="d.activeMembers"
                       [hint]="'admin.dashboard.ofTotal' | translate: { total: d.totalMembers }" />
        <app-stat-card [label]="'admin.dashboard.revenue' | translate" icon="credit-card" accent="emerald" [value]="(d.revenueThisMonth | money: 0)"
                       [hint]="revenueHint()" [hintClass]="(d.revenueChangePercent ?? 0) >= 0 ? 'text-emerald-400' : 'text-red-400'" />
        <app-stat-card [label]="'admin.dashboard.newMembers' | translate" icon="user-plus" accent="sky" [value]="d.newMembersThisMonth"
                       [hint]="'admin.dashboard.lastMonth' | translate: { count: d.newMembersLastMonth }" />
        <app-stat-card [label]="'admin.dashboard.expiring' | translate" icon="alert" accent="amber" [value]="d.expiringSoonCount"
                       [hint]="'admin.dashboard.withinDays' | translate: { days: d.expiringSoonDays }" />
      </div>

      <!-- Action items -->
      <div class="mb-6 grid gap-3 sm:grid-cols-3">
        <a routerLink="/admin/subscriptions" [queryParams]="{ status: 'Pending' }" class="card-hover flex items-center gap-3 p-4">
          <span class="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400"><app-icon name="clock" /></span>
          <div><p class="font-bold text-white">{{ d.pendingSubscriptions }}</p><p class="text-xs text-ink-400">{{ 'admin.dashboard.pendingSubs' | translate }}</p></div>
        </a>
        <a routerLink="/admin/payments" [queryParams]="{ status: 'Pending' }" class="card-hover flex items-center gap-3 p-4">
          <span class="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400"><app-icon name="credit-card" /></span>
          <div><p class="font-bold text-white">{{ d.pendingPayments }} · {{ d.pendingPaymentsAmount | money: 0 }}</p><p class="text-xs text-ink-400">{{ 'admin.dashboard.pendingPayments' | translate }}</p></div>
        </a>
        <a routerLink="/admin/messages" class="card-hover flex items-center gap-3 p-4">
          <span class="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-500/15 text-brand-400"><app-icon name="message" /></span>
          <div><p class="font-bold text-white">{{ d.unreadMessages }}</p><p class="text-xs text-ink-400">{{ 'admin.dashboard.unread' | translate }}</p></div>
        </a>
      </div>

      <div class="mb-6 grid gap-6 xl:grid-cols-3">
        <section class="card p-5 xl:col-span-2">
          <h2 class="mb-4 font-bold text-white">{{ 'admin.dashboard.revenueChart' | translate }}</h2>
          <div class="h-72"><canvas baseChart type="bar" [data]="revenueChart()" [options]="barOptions()"></canvas></div>
        </section>
        <section class="card p-5">
          <h2 class="mb-4 font-bold text-white">{{ 'admin.dashboard.byPlan' | translate }}</h2>
          <div class="h-72"><canvas baseChart type="doughnut" [data]="planChart()" [options]="doughnutOptions()"></canvas></div>
        </section>
        <section class="card p-5 xl:col-span-2">
          <h2 class="mb-4 font-bold text-white">{{ 'admin.dashboard.membersChart' | translate }}</h2>
          <div class="h-64"><canvas baseChart type="line" [data]="membersChart()" [options]="lineOptions()"></canvas></div>
        </section>
        <section class="card p-5">
          <h2 class="mb-4 font-bold text-white">{{ 'admin.dashboard.byStatus' | translate }}</h2>
          <div class="h-64"><canvas baseChart type="pie" [data]="statusChart()" [options]="doughnutOptions()"></canvas></div>
        </section>
      </div>

      <section class="card overflow-hidden">
        <div class="flex items-center justify-between border-b border-ink-700 px-6 py-4">
          <h2 class="text-lg font-bold text-white">{{ 'admin.dashboard.expiringList' | translate }}</h2>
          <a routerLink="/admin/subscriptions" [queryParams]="{ expiring: 1 }" class="text-sm font-semibold text-brand-400 hover:underline">{{ 'common.viewAll' | translate }}</a>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full whitespace-nowrap text-sm">
            <thead class="bg-ink-850 text-xs uppercase text-ink-400">
              <tr>
                <th class="px-6 py-3 text-start">{{ 'admin.fields.member' | translate }}</th>
                <th class="px-6 py-3 text-start">{{ 'member.subscription.plan' | translate }}</th>
                <th class="px-6 py-3 text-start">{{ 'member.subscription.end' | translate }}</th>
                <th class="px-6 py-3 text-start">{{ 'member.overview.daysLeft' | translate }}</th>
                <th class="px-6 py-3 text-start">{{ 'auth.phone' | translate }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-800">
              @for (s of d.expiringSoon; track s.id) {
                <tr class="hover:bg-ink-850/50">
                  <td class="px-6 py-3"><a [routerLink]="['/admin/members', s.memberProfileId]" class="font-semibold text-white hover:text-brand-400">{{ s.memberName }}</a></td>
                  <td class="px-6 py-3 text-ink-300">{{ s.planName }}</td>
                  <td class="px-6 py-3 text-ink-300">{{ s.endDate | localDate }}</td>
                  <td class="px-6 py-3"><span [class]="s.daysRemaining <= 3 ? 'badge-warning' : 'badge-muted'">{{ s.daysRemaining }}</span></td>
                  <td class="px-6 py-3 text-ink-300" dir="ltr">
                    @if (s.memberPhone) { <a [href]="'https://wa.me/' + s.memberPhone.replace('+', '')" target="_blank" rel="noopener" class="hover:text-emerald-400">{{ s.memberPhone }}</a> } @else { — }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="px-6 py-8 text-center text-ink-500">{{ 'admin.dashboard.noExpiring' | translate }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }
  `,
})
export class AdminDashboardPage {
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  protected readonly data = signal<AdminDashboard | null>(null);

  constructor() {
    inject(AdminApiService).getDashboard().pipe(takeUntilDestroyed()).subscribe((d) => this.data.set(d));
  }

  protected readonly revenueHint = computed(() => {
    const p = this.data()?.revenueChangePercent;
    if (p == null) return undefined;
    return `${p > 0 ? '+' : ''}${p}% ${this.t('admin.dashboard.vsLastMonth')}`;
  });

  private t(key: string): string {
    this.language.lang();
    return this.translate.instant(key);
  }

  private monthLabels(series: MonthlyValue[]): string[] {
    const fmt = new Intl.DateTimeFormat(this.language.locale(), { month: 'short' });
    return series.map((m) => fmt.format(new Date(m.year, m.month - 1, 1)));
  }

  protected readonly revenueChart = computed<ChartData<'bar'>>(() => {
    const s = this.data()?.revenueByMonth ?? [];
    return {
      labels: this.monthLabels(s),
      datasets: [{ label: this.t('admin.dashboard.revenue'), data: s.map((m) => m.value), backgroundColor: 'rgba(225,29,46,0.75)', hoverBackgroundColor: '#e11d2e', borderRadius: 6 }],
    };
  });

  protected readonly membersChart = computed<ChartData<'line'>>(() => {
    const s = this.data()?.newMembersByMonth ?? [];
    return {
      labels: this.monthLabels(s),
      datasets: [{ label: this.t('admin.dashboard.newMembers'), data: s.map((m) => m.value), borderColor: '#38bdf8', backgroundColor: 'rgba(56,189,248,0.15)', fill: true, tension: 0.35, pointRadius: 4 }],
    };
  });

  protected readonly planChart = computed<ChartData<'doughnut'>>(() => {
    const s = this.data()?.activeMembersByPlan ?? [];
    return { labels: s.map((x) => x.label), datasets: [{ data: s.map((x) => x.value), backgroundColor: PALETTE, borderColor: '#111', borderWidth: 3 }] };
  });

  protected readonly statusChart = computed<ChartData<'pie'>>(() => {
    const s = this.data()?.subscriptionsByStatus ?? [];
    const colors: Record<string, string> = { Active: '#34d399', Pending: '#f59e0b', Expired: '#525252', Cancelled: '#e11d2e' };
    return {
      labels: s.map((x) => this.t('status.' + x.label)),
      datasets: [{ data: s.map((x) => x.value), backgroundColor: s.map((x) => colors[x.label] ?? '#888'), borderColor: '#111', borderWidth: 3 }],
    };
  });

  private readonly axes = { x: { grid: { display: false }, ticks: { color: '#8a8a8a' } }, y: { grid: { color: 'rgba(255,255,255,0.06)' }, ticks: { color: '#8a8a8a' }, beginAtZero: true } };

  protected readonly barOptions = computed<ChartOptions<'bar'>>(() => ({
    maintainAspectRatio: false, locale: this.language.locale(), scales: this.axes,
    plugins: { legend: { display: false }, tooltip: { rtl: this.language.isRtl(), callbacks: { label: (c) => ' $' + Number(c.parsed.y).toLocaleString('en-US') } } },
  }));

  protected readonly lineOptions = computed<ChartOptions<'line'>>(() => ({
    maintainAspectRatio: false, locale: this.language.locale(), scales: { ...this.axes, y: { ...this.axes.y, ticks: { color: '#8a8a8a', precision: 0 } } },
    plugins: { legend: { display: false }, tooltip: { rtl: this.language.isRtl() } },
  }));

  protected readonly doughnutOptions = computed<ChartOptions<'doughnut' | 'pie'>>(() => ({
    maintainAspectRatio: false, locale: this.language.locale(),
    plugins: { legend: { position: 'bottom', rtl: this.language.isRtl(), labels: { color: '#b3b3b3', usePointStyle: true, boxWidth: 8, padding: 14 } }, tooltip: { rtl: this.language.isRtl() } },
  }));
}
