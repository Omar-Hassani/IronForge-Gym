import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ChartData, ChartOptions } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { DayOfWeek, NutritionPlan, WEEK_DAYS, WorkoutPlan } from '../../core/models/domain.models';
import { MemberApiService } from '../../core/services/dashboard-api.services';
import { LanguageService } from '../../core/services/language.service';
import { DashHeaderComponent } from '../../shared/components/dashboard.components';
import { IconComponent } from '../../shared/components/icon.component';
import { EmptyStateComponent, ImgComponent, SpinnerComponent } from '../../shared/components/ui.components';
import { ImageUrlPipe, LocalDatePipe, NumberPipe, TimePipe } from '../../shared/pipes/format.pipes';

const JS_DAYS: DayOfWeek[] = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// ================================================================== Workout plan (weekly)

/** Read-only weekly workout plan view (also reused by trainers to preview a plan). */
@Component({
  selector: 'app-workout-plan-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, IconComponent, ImgComponent, ImageUrlPipe],
  template: `
    <div class="mb-6 flex gap-2 overflow-x-auto pb-2">
      @for (d of days; track d) {
        <button type="button" class="relative shrink-0 rounded-lg border px-4 py-2.5 text-sm font-bold transition"
                [class]="selected() === d ? 'border-brand-500 bg-brand-500 text-white' : 'border-ink-700 bg-ink-900 text-ink-300 hover:text-white'"
                (click)="selected.set(d)">
          {{ 'days.' + d | translate }}
          @if (d === today) { <span class="absolute -top-1.5 end-1 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-ink-950"></span> }
        </button>
      }
    </div>

    @if (dayPlan(); as day) {
      <div class="mb-4 flex flex-wrap items-center gap-3">
        <h2 class="text-2xl font-bold text-white">{{ day.title }}</h2>
        @if (selected() === today) { <span class="badge-success">{{ 'member.workout.today' | translate }}</span> }
      </div>
      @if (day.isRestDay) {
        <div class="card flex items-center gap-4 p-6">
          <span class="text-4xl">🧘</span>
          <div>
            <p class="font-bold text-white">{{ 'member.workout.restDay' | translate }}</p>
            <p class="text-sm text-ink-400">{{ 'member.workout.restDayText' | translate }}</p>
          </div>
        </div>
      } @else {
        <div class="space-y-3">
          @for (ex of day.exercises; track ex.id) {
            <article class="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
              <div class="flex items-center gap-4 sm:flex-1">
                <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-500 font-display text-lg font-bold text-white">{{ $index + 1 }}</span>
                <div class="h-14 w-14 shrink-0 overflow-hidden rounded-lg">
                  <app-img [src]="ex.imageUrl | imageUrl" [alt]="ex.exerciseName" imgClass="h-full w-full object-cover" />
                </div>
                <div class="min-w-0">
                  <p class="font-bold text-white">{{ ex.exerciseName }}</p>
                  <p class="text-xs text-ink-400">{{ 'enums.muscle.' + ex.muscleGroup | translate }}</p>
                  @if (ex.notes) { <p class="mt-1 text-xs text-amber-300/90" dir="auto">{{ ex.notes }}</p> }
                </div>
              </div>
              <div class="grid grid-cols-3 gap-2 text-center sm:w-72">
                <div class="rounded-md bg-ink-850 px-2 py-2"><p class="text-[11px] uppercase text-ink-500">{{ 'plans.sets' | translate }}</p><p class="font-bold text-white">{{ ex.sets }}</p></div>
                <div class="rounded-md bg-ink-850 px-2 py-2"><p class="text-[11px] uppercase text-ink-500">{{ 'plans.reps' | translate }}</p><p class="font-bold text-white" dir="ltr">{{ ex.reps }}</p></div>
                <div class="rounded-md bg-ink-850 px-2 py-2"><p class="text-[11px] uppercase text-ink-500">{{ 'plans.rest' | translate }}</p><p class="font-bold text-white">{{ ex.restSeconds }}s</p></div>
              </div>
              @if (ex.videoUrl) {
                <a [href]="ex.videoUrl" target="_blank" rel="noopener" class="btn-ghost btn-sm shrink-0"><app-icon name="youtube" [size]="16" />{{ 'plans.video' | translate }}</a>
              }
            </article>
          }
        </div>
      }
    } @else {
      <div class="card p-6 text-ink-400">{{ 'member.workout.noDay' | translate }}</div>
    }
  `,
})
export class WorkoutPlanViewComponent {
  readonly plan = input<WorkoutPlan | null>(null);
  protected readonly days = WEEK_DAYS;
  protected readonly today = JS_DAYS[new Date().getDay()];
  protected readonly selected = signal<DayOfWeek>(this.today);
  protected readonly dayPlan = computed(() => this.plan()?.days.find((d) => d.dayOfWeek === this.selected()) ?? null);
}

@Component({
  selector: 'app-member-workout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, IconComponent, DashHeaderComponent, SpinnerComponent, EmptyStateComponent, WorkoutPlanViewComponent, LocalDatePipe],
  template: `
    <app-dash-header [title]="'member.nav.workout' | translate" [subtitle]="plan()?.title ?? ''" />
    @if (loading()) {
      <app-spinner />
    } @else if (!plan()) {
      <app-empty-state icon="dumbbell" [title]="'member.workout.noPlan' | translate" [message]="'member.workout.noPlanText' | translate" />
    } @else {
      <div class="mb-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-400">
        <span class="flex items-center gap-1.5"><app-icon name="user" [size]="16" class="text-brand-500" />{{ 'plans.coach' | translate }}: <b class="text-white">{{ plan()!.trainerName }}</b></span>
        <span class="flex items-center gap-1.5"><app-icon name="calendar" [size]="16" class="text-brand-500" />{{ 'plans.since' | translate }} {{ plan()!.startDate | localDate }}</span>
        <span class="flex items-center gap-1.5"><app-icon name="flame" [size]="16" class="text-brand-500" />{{ plan()!.trainingDays }} {{ 'plans.trainingDays' | translate }}</span>
      </div>
      @if (plan()!.notes) {
        <div class="mb-6 flex gap-3 rounded-lg border border-ink-700 bg-ink-900 p-4 text-sm text-ink-300">
          <app-icon name="info" [size]="18" class="text-brand-500" /><span dir="auto">{{ plan()!.notes }}</span>
        </div>
      }
      <app-workout-plan-view [plan]="plan()" />
    }
  `,
})
export class MemberWorkoutPage {
  protected readonly loading = signal(true);
  protected readonly plan = signal<WorkoutPlan | null>(null);

  constructor() {
    inject(MemberApiService).getWorkoutPlan().pipe(takeUntilDestroyed()).subscribe({
      next: (p) => { this.plan.set(p); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

}

// ================================================================== Nutrition plan

/** Read-only nutrition plan view with macro doughnut (requires provideCharts). */
@Component({
  selector: 'app-nutrition-plan-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, IconComponent, BaseChartDirective, NumberPipe, TimePipe],
  template: `
    @if (plan(); as p) {
      <div class="mb-6 grid gap-4 lg:grid-cols-3">
        <div class="grid grid-cols-2 gap-4 lg:col-span-2">
          @for (m of macros(); track m.key) {
            <div class="card p-5">
              <p class="text-sm font-semibold text-ink-400">{{ 'nutrition.' + m.key | translate }}</p>
              <p class="mt-2 font-display text-3xl font-bold" [style.color]="m.color">{{ m.value | num: 0 }}<span class="ms-1 text-base text-ink-400">{{ m.unit }}</span></p>
            </div>
          }
        </div>
        <div class="card flex items-center justify-center p-5">
          <div class="h-48 w-48"><canvas baseChart type="doughnut" [data]="chartData()" [options]="chartOptions()"></canvas></div>
        </div>
      </div>

      <div class="relative space-y-4 ps-8 before:absolute before:inset-y-2 before:start-3 before:w-0.5 before:bg-ink-700">
        @for (meal of p.meals; track meal.id) {
          <article class="card relative p-5">
            <span class="absolute -start-[1.95rem] top-6 h-4 w-4 rounded-full border-4 border-ink-950 bg-brand-500"></span>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h3 class="text-lg font-bold text-white">{{ meal.name }}</h3>
              @if (meal.time) { <span class="badge-muted"><app-icon name="clock" [size]="12" />{{ meal.time | time }}</span> }
            </div>
            <p class="mt-2 text-ink-300" dir="auto">{{ meal.description }}</p>
            <div class="mt-4 flex flex-wrap gap-2 text-xs">
              <span class="badge-brand">{{ meal.calories }} kcal</span>
              <span class="badge bg-sky-500/15 text-sky-300">P {{ meal.proteinGrams | num: 0 }}g</span>
              <span class="badge bg-amber-500/15 text-amber-300">C {{ meal.carbsGrams | num: 0 }}g</span>
              <span class="badge bg-violet-500/15 text-violet-300">F {{ meal.fatGrams | num: 0 }}g</span>
            </div>
          </article>
        }
      </div>
    }
  `,
})
export class NutritionPlanViewComponent {
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  readonly plan = input<NutritionPlan | null>(null);

  protected readonly macros = computed(() => {
    const p = this.plan();
    if (!p) return [];
    return [
      { key: 'calories', value: p.totalCalories, unit: 'kcal', color: '#ffffff' },
      { key: 'protein', value: p.totalProtein, unit: 'g', color: '#7dd3fc' },
      { key: 'carbs', value: p.totalCarbs, unit: 'g', color: '#fcd34d' },
      { key: 'fat', value: p.totalFat, unit: 'g', color: '#c4b5fd' },
    ];
  });

  protected readonly chartData = computed<ChartData<'doughnut'>>(() => {
    const p = this.plan();
    this.language.lang();
    return {
      labels: ['protein', 'carbs', 'fat'].map((k) => this.translate.instant('nutrition.' + k)),
      datasets: [{
        // Calories from each macro (4/4/9 kcal per gram).
        data: p ? [p.totalProtein * 4, p.totalCarbs * 4, p.totalFat * 9] : [],
        backgroundColor: ['#38bdf8', '#f59e0b', '#a78bfa'],
        borderColor: '#111111',
        borderWidth: 3,
      }],
    };
  });

  protected readonly chartOptions = computed<ChartOptions<'doughnut'>>(() => ({
    cutout: '68%',
    locale: this.language.locale(),
    plugins: {
      legend: { position: 'bottom', rtl: this.language.isRtl(), labels: { color: '#b3b3b3', usePointStyle: true, boxWidth: 8 } },
      tooltip: { rtl: this.language.isRtl(), callbacks: { label: (c) => ` ${c.label}: ${Math.round(c.parsed)} kcal` } },
    },
  }));
}

@Component({
  selector: 'app-member-nutrition',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, IconComponent, DashHeaderComponent, SpinnerComponent, EmptyStateComponent, NutritionPlanViewComponent],
  template: `
    <app-dash-header [title]="'member.nav.nutrition' | translate" [subtitle]="plan()?.title ?? ''" />
    @if (loading()) {
      <app-spinner />
    } @else if (!plan()) {
      <app-empty-state icon="apple" [title]="'member.nutrition.noPlan' | translate" [message]="'member.nutrition.noPlanText' | translate" />
    } @else {
      <div class="mb-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-400">
        <span class="flex items-center gap-1.5"><app-icon name="user" [size]="16" class="text-brand-500" />{{ 'plans.coach' | translate }}: <b class="text-white">{{ plan()!.trainerName }}</b></span>
        @if (plan()!.dailyCalories) {
          <span class="flex items-center gap-1.5"><app-icon name="target" [size]="16" class="text-brand-500" />{{ 'nutrition.target' | translate }}: <b class="text-white">{{ plan()!.dailyCalories }} kcal</b></span>
        }
      </div>
      @if (plan()!.notes) {
        <div class="mb-6 flex gap-3 rounded-lg border border-ink-700 bg-ink-900 p-4 text-sm text-ink-300">
          <app-icon name="info" [size]="18" class="text-brand-500" /><span dir="auto">{{ plan()!.notes }}</span>
        </div>
      }
      <app-nutrition-plan-view [plan]="plan()" />
    }
  `,
})
export class MemberNutritionPage {
  protected readonly loading = signal(true);
  protected readonly plan = signal<NutritionPlan | null>(null);

  constructor() {
    inject(MemberApiService).getNutritionPlan().pipe(takeUntilDestroyed()).subscribe({
      next: (p) => { this.plan.set(p); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

}
