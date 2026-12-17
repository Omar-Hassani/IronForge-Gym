import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ClassBooking, MySubscriptionStatus, ProgressOverview, TodayWorkout } from '../../core/models/domain.models';
import { AuthService } from '../../core/services/auth.service';
import { MemberApiService } from '../../core/services/dashboard-api.services';
import { StatCardComponent } from '../../shared/components/dashboard.components';
import { IconComponent } from '../../shared/components/icon.component';
import { SpinnerComponent } from '../../shared/components/ui.components';
import { LocalDatePipe, NumberPipe, TimePipe } from '../../shared/pipes/format.pipes';

@Component({
  selector: 'app-member-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, StatCardComponent, SpinnerComponent, LocalDatePipe, TimePipe, NumberPipe],
  template: `
    <div class="mb-8">
      <p class="eyebrow">{{ 'member.overview.eyebrow' | translate }}</p>
      <h1 class="mt-2 text-3xl font-bold uppercase text-white sm:text-4xl">{{ 'dashboard.welcome' | translate: { name: auth.user()?.firstName } }}</h1>
    </div>

    <!-- Membership alerts -->
    @if (status(); as s) {
      @if (s.showRenewalAlert) {
        <div class="mb-6 flex flex-col gap-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-5 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <div class="flex items-start gap-3">
            <app-icon name="alert" class="mt-0.5 text-amber-400" />
            <div>
              <p class="font-bold text-white">{{ 'member.alerts.expiringTitle' | translate: { days: s.remainingDays } }}</p>
              <p class="text-sm text-ink-300">{{ 'member.alerts.expiringText' | translate }}</p>
            </div>
          </div>
          <a routerLink="/member/subscription" class="btn-primary btn-sm shrink-0">{{ 'member.alerts.renewNow' | translate }}</a>
        </div>
      } @else if (!s.hasActiveSubscription && !s.pending) {
        <div class="mb-6 flex flex-col gap-4 rounded-xl border border-brand-500/40 bg-brand-500/10 p-5 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <div class="flex items-start gap-3">
            <app-icon name="info" class="mt-0.5 text-brand-400" />
            <div>
              <p class="font-bold text-white">{{ 'member.alerts.noMembershipTitle' | translate }}</p>
              <p class="text-sm text-ink-300">{{ 'member.alerts.noMembershipText' | translate }}</p>
            </div>
          </div>
          <a routerLink="/member/subscription" class="btn-primary btn-sm shrink-0">{{ 'member.alerts.choosePlan' | translate }}</a>
        </div>
      } @else if (s.pending) {
        <div class="mb-6 flex items-start gap-3 rounded-xl border border-sky-500/40 bg-sky-500/10 p-5">
          <app-icon name="clock" class="mt-0.5 text-sky-400" />
          <p class="text-sm text-ink-100">{{ 'member.alerts.pending' | translate: { plan: s.pending.planName } }}</p>
        </div>
      }
    }

    <!-- Stats -->
    <div class="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div class="card flex items-center gap-5 p-5">
        <svg viewBox="0 0 36 36" class="h-20 w-20 shrink-0 -rotate-90">
          <circle cx="18" cy="18" r="15.9" fill="none" stroke="#262626" stroke-width="3.2" />
          <circle cx="18" cy="18" r="15.9" fill="none" stroke-linecap="round" stroke-width="3.2"
                  [attr.stroke]="(status()?.showRenewalAlert ? '#f59e0b' : '#e11d2e')"
                  [attr.stroke-dasharray]="ringPercent() + ' 100'" />
        </svg>
        <div>
          <p class="text-sm font-semibold text-ink-400">{{ 'member.overview.daysLeft' | translate }}</p>
          <p class="font-display text-3xl font-bold text-white">{{ status()?.remainingDays ?? 0 }}</p>
          <p class="text-xs text-ink-500">{{ status()?.current?.planName ?? ('member.overview.noPlan' | translate) }}</p>
        </div>
      </div>
      <app-stat-card [label]="'member.overview.currentWeight' | translate" icon="activity"
                     [value]="progress()?.currentWeight != null ? (progress()!.currentWeight! | num) + ' kg' : '—'"
                     [hint]="weightHint()" [hintClass]="(progress()?.weightChange ?? 0) >= 0 ? 'text-emerald-400' : 'text-sky-400'" />
      <app-stat-card [label]="'member.overview.upcomingClasses' | translate" icon="calendar" accent="sky" [value]="bookingsCount()" />
      <app-stat-card [label]="'member.overview.bodyFat' | translate" icon="target" accent="amber"
                     [value]="progress()?.currentBodyFat != null ? (progress()!.currentBodyFat! | num) + '%' : '—'" />
    </div>

    <div class="grid gap-6 lg:grid-cols-5">
      <!-- Today's workout -->
      <section class="card p-6 lg:col-span-3">
        <div class="mb-5 flex items-center justify-between">
          <h2 class="flex items-center gap-2 text-xl font-bold text-white"><app-icon name="dumbbell" class="text-brand-500" />{{ 'member.overview.todayWorkout' | translate }}</h2>
          <a routerLink="/member/workout" class="text-sm font-semibold text-brand-400 hover:underline">{{ 'member.overview.fullPlan' | translate }}</a>
        </div>
        @if (today() === null) {
          <app-spinner [block]="false" />
        } @else if (!today()!.hasPlan) {
          <p class="text-ink-400">{{ 'member.workout.noPlan' | translate }}</p>
        } @else if (!today()!.day || today()!.day!.isRestDay) {
          <div class="flex items-center gap-4 rounded-lg bg-ink-850 p-5">
            <span class="text-4xl">🧘</span>
            <div>
              <p class="font-bold text-white">{{ 'member.workout.restDay' | translate }}</p>
              <p class="text-sm text-ink-400">{{ 'member.workout.restDayText' | translate }}</p>
            </div>
          </div>
        } @else {
          <p class="mb-4 font-semibold text-brand-400">{{ today()!.day!.title }}</p>
          <ul class="divide-y divide-ink-800">
            @for (ex of today()!.day!.exercises; track ex.id) {
              <li class="flex items-center justify-between gap-4 py-3">
                <div class="flex items-center gap-3">
                  <span class="flex h-8 w-8 items-center justify-center rounded-md bg-ink-800 text-sm font-bold text-ink-300">{{ $index + 1 }}</span>
                  <div>
                    <p class="font-semibold text-white">{{ ex.exerciseName }}</p>
                    <p class="text-xs text-ink-500">{{ 'enums.muscle.' + ex.muscleGroup | translate }}</p>
                  </div>
                </div>
                <p class="shrink-0 text-sm font-bold text-ink-100" dir="ltr">{{ ex.sets }} × {{ ex.reps }}</p>
              </li>
            }
          </ul>
        }
      </section>

      <!-- Upcoming bookings -->
      <section class="card p-6 lg:col-span-2">
        <div class="mb-5 flex items-center justify-between">
          <h2 class="flex items-center gap-2 text-xl font-bold text-white"><app-icon name="calendar" class="text-brand-500" />{{ 'member.overview.myClasses' | translate }}</h2>
          <a routerLink="/member/classes" class="text-sm font-semibold text-brand-400 hover:underline">{{ 'member.overview.bookClass' | translate }}</a>
        </div>
        @if (bookings() === null) {
          <app-spinner [block]="false" />
        } @else {
          @for (b of bookings(); track b.id) {
            <div class="mb-3 flex items-center gap-4 rounded-lg bg-ink-850 p-3">
              <div class="w-14 shrink-0 rounded-md bg-brand-500/15 py-1.5 text-center">
                <p class="text-xs font-semibold text-brand-400">{{ b.classDate | localDate: 'weekday' }}</p>
              </div>
              <div class="min-w-0">
                <p class="truncate font-semibold text-white">{{ b.classTitle }}</p>
                <p class="text-xs text-ink-400">{{ b.startTime | time }} · {{ b.trainerName }}</p>
              </div>
            </div>
          } @empty {
            <p class="text-ink-400">{{ 'member.overview.noBookings' | translate }}</p>
          }
        }
      </section>
    </div>

    <!-- Quick links -->
    <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      @for (q of quick; track q.path) {
        <a [routerLink]="q.path" class="card-hover flex items-center gap-4 p-5">
          <span class="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-500/15 text-brand-400"><app-icon [name]="q.icon" /></span>
          <span class="font-semibold text-white">{{ q.key | translate }}</span>
        </a>
      }
    </div>
  `,
})
export class MemberOverviewPage {
  private readonly api = inject(MemberApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);

  protected readonly status = signal<MySubscriptionStatus | null>(null);
  protected readonly today = signal<TodayWorkout | null>(null);
  protected readonly progress = signal<ProgressOverview | null>(null);
  protected readonly bookings = signal<ClassBooking[] | null>(null);
  protected readonly bookingsCount = signal<number | string>('—');

  protected readonly ringPercent = computed(() => {
    const s = this.status();
    if (!s?.current || !s.totalDays) return 0;
    return Math.min(100, Math.round((s.current.daysRemaining / s.totalDays) * 100));
  });

  protected readonly weightHint = computed(() => {
    const c = this.progress()?.weightChange;
    if (c == null) return undefined;
    return `${c > 0 ? '+' : ''}${c.toFixed(1)} kg`;
  });

  protected readonly quick = [
    { path: '/member/progress', key: 'member.nav.progress', icon: 'trending-up' },
    { path: '/member/nutrition', key: 'member.nav.nutrition', icon: 'apple' },
    { path: '/member/payments', key: 'member.nav.payments', icon: 'credit-card' },
    { path: '/member/profile', key: 'member.nav.profile', icon: 'user' },
  ];

  constructor() {
    const until = <T>() => takeUntilDestroyed<T>(this.destroyRef);
    this.api.getSubscriptionStatus().pipe(until()).subscribe((s) => this.status.set(s));
    this.api.getTodayWorkout().pipe(until()).subscribe({ next: (t) => this.today.set(t), error: () => this.today.set({ hasPlan: false } as TodayWorkout) });
    this.api.getProgress().pipe(until()).subscribe((p) => this.progress.set(p));
    this.api.getBookings({ upcoming: true, status: 'Booked', pageSize: 4 }).pipe(until()).subscribe({
      next: (r) => { this.bookings.set(r.items); this.bookingsCount.set(r.totalCount); },
      error: () => this.bookings.set([]),
    });
  }
}
