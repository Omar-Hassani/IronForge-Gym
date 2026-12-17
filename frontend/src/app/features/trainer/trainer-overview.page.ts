import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TrainerDashboard } from '../../core/models/domain.models';
import { AuthService } from '../../core/services/auth.service';
import { TrainerApiService } from '../../core/services/dashboard-api.services';
import { StatCardComponent } from '../../shared/components/dashboard.components';
import { IconComponent } from '../../shared/components/icon.component';
import { SpinnerComponent } from '../../shared/components/ui.components';
import { ImageUrlPipe, LocalDatePipe, NumberPipe, TimePipe } from '../../shared/pipes/format.pipes';

@Component({
  selector: 'app-trainer-overview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, StatCardComponent, SpinnerComponent, LocalDatePipe, TimePipe, NumberPipe, ImageUrlPipe],
  template: `
    <div class="mb-8">
      <p class="eyebrow">{{ 'trainer.overview.eyebrow' | translate }}</p>
      <h1 class="mt-2 text-3xl font-bold uppercase text-white sm:text-4xl">{{ 'dashboard.welcome' | translate: { name: auth.user()?.firstName } }}</h1>
    </div>

    @if (data() === null) {
      <app-spinner />
    } @else {
      @let d = data()!;
      <div class="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <app-stat-card [label]="'trainer.overview.members' | translate" icon="users" [value]="d.assignedMembers"
                       [hint]="'trainer.overview.activeCount' | translate: { count: d.activeMembers }" />
        <app-stat-card [label]="'trainer.overview.classes' | translate" icon="calendar" accent="sky" [value]="d.classesPerWeek" />
        <app-stat-card [label]="'trainer.overview.bookings' | translate" icon="check-circle" accent="emerald" [value]="d.bookingsThisWeek" />
        <app-stat-card [label]="'trainer.overview.needPlans' | translate" icon="alert" accent="amber"
                       [value]="d.membersWithoutWorkoutPlan"
                       [hint]="'trainer.overview.needNutrition' | translate: { count: d.membersWithoutNutritionPlan }" />
      </div>

      @if (d.membersWithoutWorkoutPlan > 0) {
        <div class="mb-6 flex flex-col gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p class="flex items-center gap-2 text-sm text-ink-100"><app-icon name="alert" [size]="18" class="text-amber-400" />
            {{ 'trainer.overview.missingPlans' | translate: { count: d.membersWithoutWorkoutPlan } }}</p>
          <a routerLink="/trainer/members" class="btn-outline btn-sm">{{ 'trainer.overview.reviewMembers' | translate }}</a>
        </div>
      }

      <div class="grid gap-6 lg:grid-cols-2">
        <section class="card p-6">
          <div class="mb-5 flex items-center justify-between">
            <h2 class="flex items-center gap-2 text-xl font-bold text-white"><app-icon name="calendar" class="text-brand-500" />{{ 'trainer.overview.upcoming' | translate }}</h2>
            <a routerLink="/trainer/schedule" class="text-sm font-semibold text-brand-400 hover:underline">{{ 'common.viewAll' | translate }}</a>
          </div>
          @for (c of d.upcomingClasses; track c.id + c.date) {
            <div class="mb-3 flex items-center gap-4 rounded-lg bg-ink-850 p-3">
              <div class="w-16 shrink-0 text-center">
                <p class="text-xs font-semibold text-brand-400">{{ c.date | localDate: 'weekday' }}</p>
                <p class="text-xs text-ink-400" dir="ltr">{{ c.startTime | time }}</p>
              </div>
              <div class="min-w-0 flex-1">
                <p class="truncate font-semibold text-white">{{ c.title }}</p>
                <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-700">
                  <div class="h-full rounded-full bg-brand-500" [style.width.%]="(c.bookedCount / c.capacity) * 100"></div>
                </div>
              </div>
              <p class="shrink-0 text-sm font-bold text-ink-100">{{ c.bookedCount }}/{{ c.capacity }}</p>
            </div>
          } @empty {
            <p class="text-ink-400">{{ 'trainer.overview.noClasses' | translate }}</p>
          }
        </section>

        <section class="card p-6">
          <div class="mb-5 flex items-center justify-between">
            <h2 class="flex items-center gap-2 text-xl font-bold text-white"><app-icon name="trending-up" class="text-brand-500" />{{ 'trainer.overview.recent' | translate }}</h2>
            <a routerLink="/trainer/members" class="text-sm font-semibold text-brand-400 hover:underline">{{ 'common.viewAll' | translate }}</a>
          </div>
          @for (m of d.recentlyActiveMembers; track m.memberProfileId) {
            <a [routerLink]="['/trainer/members', m.memberProfileId]" class="mb-3 flex items-center gap-3 rounded-lg bg-ink-850 p-3 hover:bg-ink-800">
              @if (m.profileImageUrl) {
                <img [src]="m.profileImageUrl | imageUrl" alt="" class="h-10 w-10 rounded-full object-cover" />
              } @else {
                <span class="flex h-10 w-10 items-center justify-center rounded-full bg-ink-700 font-bold text-white">{{ m.fullName.charAt(0) }}</span>
              }
              <div class="min-w-0 flex-1">
                <p class="truncate font-semibold text-white">{{ m.fullName }}</p>
                <p class="text-xs text-ink-400">{{ 'trainer.members.lastEntry' | translate }}: {{ m.lastProgressDate | localDate }}</p>
              </div>
              @if (m.weightChange != null) {
                <span class="shrink-0 text-sm font-bold" [class]="m.weightChange >= 0 ? 'text-emerald-400' : 'text-sky-400'" dir="ltr">
                  {{ m.weightChange > 0 ? '+' : '' }}{{ m.weightChange | num }} kg
                </span>
              }
            </a>
          } @empty {
            <p class="text-ink-400">{{ 'trainer.overview.noActivity' | translate }}</p>
          }
        </section>
      </div>
    }
  `,
})
export class TrainerOverviewPage {
  protected readonly auth = inject(AuthService);
  protected readonly data = signal<TrainerDashboard | null>(null);

  constructor() {
    inject(TrainerApiService).getDashboard().pipe(takeUntilDestroyed()).subscribe((d) => this.data.set(d));
  }
}
