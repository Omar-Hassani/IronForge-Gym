import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { PagedResult } from '../../core/models/api.models';
import { MemberDetail, NutritionPlanSummary, ProgressOverview, TrainerMember, WorkoutPlanSummary } from '../../core/models/domain.models';
import { TrainerApiService } from '../../core/services/dashboard-api.services';
import { ConfirmService, ToastService } from '../../core/services/ui.services';
import { DashHeaderComponent, StatusBadgeComponent } from '../../shared/components/dashboard.components';
import { IconComponent } from '../../shared/components/icon.component';
import { ProgressChartsComponent } from '../../shared/components/progress-charts.component';
import { EmptyStateComponent, PaginationComponent, SpinnerComponent } from '../../shared/components/ui.components';
import { ImageUrlPipe, LocalDatePipe, NumberPipe } from '../../shared/pipes/format.pipes';

// ================================================================== Members list

@Component({
  selector: 'app-trainer-members',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, DashHeaderComponent, SpinnerComponent, EmptyStateComponent, PaginationComponent,
    ImageUrlPipe, LocalDatePipe, NumberPipe],
  template: `
    <app-dash-header [title]="'trainer.nav.members' | translate" [subtitle]="'trainer.members.subtitle' | translate" />

    <div class="relative mb-6 max-w-md">
      <app-icon name="search" [size]="18" class="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-500" />
      <input type="search" class="form-control ps-10" [placeholder]="'trainer.members.search' | translate" (input)="search$.next($any($event.target).value)" />
    </div>

    @if (loading()) {
      <app-spinner />
    } @else if (!result()?.items?.length) {
      <app-empty-state icon="users" [title]="'trainer.members.empty' | translate" />
    } @else {
      <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        @for (m of result()!.items; track m.memberProfileId) {
          <a [routerLink]="[m.memberProfileId]" class="card-hover block p-5">
            <div class="flex items-center gap-3">
              @if (m.profileImageUrl) {
                <img [src]="m.profileImageUrl | imageUrl" alt="" class="h-12 w-12 rounded-full object-cover" />
              } @else {
                <span class="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-ember-500 text-lg font-bold text-white">{{ m.fullName.charAt(0) }}</span>
              }
              <div class="min-w-0 flex-1">
                <p class="truncate font-bold text-white">{{ m.fullName }}</p>
                <p class="truncate text-xs text-ink-400">{{ m.goal ? ('enums.fitnessGoal.' + m.goal | translate) : m.email }}</p>
              </div>
              <span [class]="m.hasActiveMembership ? 'badge-success' : 'badge-muted'">{{ (m.hasActiveMembership ? 'status.Active' : 'status.Expired') | translate }}</span>
            </div>
            <div class="mt-4 grid grid-cols-3 gap-2 text-center">
              <div class="rounded-md bg-ink-850 p-2">
                <p class="text-[11px] uppercase text-ink-500">{{ 'progress.weight' | translate }}</p>
                <p class="font-bold text-white">{{ m.currentWeight != null ? (m.currentWeight | num) : '—' }}</p>
              </div>
              <div class="rounded-md bg-ink-850 p-2">
                <p class="text-[11px] uppercase text-ink-500">{{ 'member.progress.change' | translate }}</p>
                <p class="font-bold" [class]="(m.weightChange ?? 0) >= 0 ? 'text-emerald-400' : 'text-sky-400'" dir="ltr">
                  {{ m.weightChange != null ? (m.weightChange > 0 ? '+' : '') + (m.weightChange | num) : '—' }}
                </p>
              </div>
              <div class="rounded-md bg-ink-850 p-2">
                <p class="text-[11px] uppercase text-ink-500">{{ 'progress.bodyFat' | translate }}</p>
                <p class="font-bold text-white">{{ m.currentBodyFat != null ? (m.currentBodyFat | num) + '%' : '—' }}</p>
              </div>
            </div>
            <div class="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span [class]="m.hasActiveWorkoutPlan ? 'badge-brand' : 'badge-warning'"><app-icon name="dumbbell" [size]="12" />{{ (m.hasActiveWorkoutPlan ? 'trainer.members.hasWorkout' : 'trainer.members.noWorkout') | translate }}</span>
              <span [class]="m.hasActiveNutritionPlan ? 'badge-brand' : 'badge-warning'"><app-icon name="apple" [size]="12" />{{ (m.hasActiveNutritionPlan ? 'trainer.members.hasNutrition' : 'trainer.members.noNutrition') | translate }}</span>
            </div>
            @if (m.lastProgressDate) { <p class="mt-3 text-xs text-ink-500">{{ 'trainer.members.lastEntry' | translate }}: {{ m.lastProgressDate | localDate }}</p> }
          </a>
        }
      </div>
      <app-pagination [page]="page()" [totalPages]="result()!.totalPages" (pageChange)="page.set($event); load()" />
    }
  `,
})
export class TrainerMembersPage {
  private readonly api = inject(TrainerApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly search$ = new Subject<string>();
  private readonly term = signal('');
  protected readonly page = signal(1);
  protected readonly loading = signal(true);
  protected readonly result = signal<PagedResult<TrainerMember> | null>(null);

  constructor() {
    this.search$.pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed()).subscribe((t) => {
      this.term.set(t);
      this.page.set(1);
      this.load();
    });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getMembers({ search: this.term(), pageNumber: this.page(), pageSize: 12 }).pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (r) => { this.result.set(r); this.loading.set(false); }, error: () => this.loading.set(false) });
  }
}

// ================================================================== Member details

@Component({
  selector: 'app-trainer-member-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, StatusBadgeComponent, SpinnerComponent, ProgressChartsComponent, ImageUrlPipe, LocalDatePipe, NumberPipe],
  template: `
    <a [routerLink]="membersPath" class="mb-6 inline-flex items-center gap-2 text-sm text-ink-400 hover:text-brand-400">
      <app-icon name="arrow-left" [size]="16" [flip]="true" />{{ 'trainer.members.back' | translate }}
    </a>

    @if (member() === null) {
      <app-spinner />
    } @else {
      @let m = member()!;
      <div class="mb-6 card flex flex-col gap-6 p-6 md:flex-row md:items-center">
        @if (m.profileImageUrl) {
          <img [src]="m.profileImageUrl | imageUrl" alt="" class="h-20 w-20 rounded-full object-cover" />
        } @else {
          <span class="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-ember-500 text-3xl font-bold text-white">{{ m.firstName.charAt(0) }}</span>
        }
        <div class="flex-1">
          <div class="flex flex-wrap items-center gap-3">
            <h1 class="text-3xl font-bold uppercase text-white">{{ m.fullName }}</h1>
            <app-status-badge [status]="m.membershipState" />
          </div>
          <p class="mt-1 text-sm text-ink-400" dir="ltr">{{ m.email }} @if (m.phoneNumber) { · {{ m.phoneNumber }} }</p>
        </div>
        <div class="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div class="rounded-lg bg-ink-850 px-4 py-2"><p class="text-xs text-ink-500">{{ 'profile.goal' | translate }}</p><p class="font-semibold text-white">{{ m.goal ? ('enums.fitnessGoal.' + m.goal | translate) : '—' }}</p></div>
          <div class="rounded-lg bg-ink-850 px-4 py-2"><p class="text-xs text-ink-500">{{ 'profile.height' | translate }}</p><p class="font-semibold text-white">{{ m.heightCm ?? '—' }} cm</p></div>
          <div class="rounded-lg bg-ink-850 px-4 py-2"><p class="text-xs text-ink-500">{{ 'profile.age' | translate }}</p><p class="font-semibold text-white">{{ m.age ?? '—' }}</p></div>
          <div class="rounded-lg bg-ink-850 px-4 py-2"><p class="text-xs text-ink-500">BMI</p><p class="font-semibold text-white">{{ m.bmi ?? '—' }}</p></div>
        </div>
      </div>

      <!-- Plans -->
      <div class="mb-6 grid gap-6 lg:grid-cols-2">
        <section class="card p-6">
          <div class="mb-4 flex items-center justify-between">
            <h2 class="flex items-center gap-2 text-lg font-bold text-white"><app-icon name="dumbbell" class="text-brand-500" />{{ 'trainer.plans.workout' | translate }}</h2>
            <a [routerLink]="[plansBase + '/workout-plans/new']" [queryParams]="{ member: m.id }" class="btn-primary btn-sm"><app-icon name="plus" [size]="14" />{{ 'trainer.plans.new' | translate }}</a>
          </div>
          @for (p of workoutPlans(); track p.id) {
            <div class="mb-2 flex items-center gap-3 rounded-lg bg-ink-850 p-3">
              <div class="min-w-0 flex-1">
                <p class="truncate font-semibold text-white">{{ p.title }}</p>
                <p class="text-xs text-ink-400">{{ p.startDate | localDate }} · {{ p.trainingDays }} {{ 'plans.trainingDays' | translate }}</p>
              </div>
              @if (p.isActive) { <span class="badge-success">{{ 'status.Active' | translate }}</span> }
              <a [routerLink]="[plansBase + '/workout-plans', p.id]" class="rounded p-1.5 text-ink-400 hover:bg-ink-800 hover:text-white" [attr.aria-label]="'common.edit' | translate"><app-icon name="pencil" [size]="16" /></a>
              <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-red-500/10 hover:text-red-400" (click)="deleteWorkout(p)" [attr.aria-label]="'common.delete' | translate"><app-icon name="trash" [size]="16" /></button>
            </div>
          } @empty {
            <p class="text-sm text-ink-400">{{ 'trainer.plans.noWorkout' | translate }}</p>
          }
        </section>

        <section class="card p-6">
          <div class="mb-4 flex items-center justify-between">
            <h2 class="flex items-center gap-2 text-lg font-bold text-white"><app-icon name="apple" class="text-brand-500" />{{ 'trainer.plans.nutrition' | translate }}</h2>
            <a [routerLink]="[plansBase + '/nutrition-plans/new']" [queryParams]="{ member: m.id }" class="btn-primary btn-sm"><app-icon name="plus" [size]="14" />{{ 'trainer.plans.new' | translate }}</a>
          </div>
          @for (p of nutritionPlans(); track p.id) {
            <div class="mb-2 flex items-center gap-3 rounded-lg bg-ink-850 p-3">
              <div class="min-w-0 flex-1">
                <p class="truncate font-semibold text-white">{{ p.title }}</p>
                <p class="text-xs text-ink-400">{{ p.startDate | localDate }} · {{ p.mealsCount }} {{ 'trainer.plans.meals' | translate }}@if (p.dailyCalories) { · {{ p.dailyCalories }} kcal }</p>
              </div>
              @if (p.isActive) { <span class="badge-success">{{ 'status.Active' | translate }}</span> }
              <a [routerLink]="[plansBase + '/nutrition-plans', p.id]" class="rounded p-1.5 text-ink-400 hover:bg-ink-800 hover:text-white" [attr.aria-label]="'common.edit' | translate"><app-icon name="pencil" [size]="16" /></a>
              <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-red-500/10 hover:text-red-400" (click)="deleteNutrition(p)" [attr.aria-label]="'common.delete' | translate"><app-icon name="trash" [size]="16" /></button>
            </div>
          } @empty {
            <p class="text-sm text-ink-400">{{ 'trainer.plans.noNutrition' | translate }}</p>
          }
        </section>
      </div>

      <!-- Progress -->
      <h2 class="mb-4 text-2xl font-bold uppercase text-white">{{ 'member.nav.progress' | translate }}</h2>
      @if (progress(); as pr) {
        @if (pr.entries.length) {
          <div class="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div class="card p-4"><p class="text-xs text-ink-500">{{ 'member.progress.startWeight' | translate }}</p><p class="font-display text-2xl font-bold text-white">{{ pr.startWeight | num }} kg</p></div>
            <div class="card p-4"><p class="text-xs text-ink-500">{{ 'member.overview.currentWeight' | translate }}</p><p class="font-display text-2xl font-bold text-white">{{ pr.currentWeight | num }} kg</p></div>
            <div class="card p-4"><p class="text-xs text-ink-500">{{ 'member.progress.change' | translate }}</p><p class="font-display text-2xl font-bold text-emerald-400" dir="ltr">{{ (pr.weightChange ?? 0) > 0 ? '+' : '' }}{{ pr.weightChange | num }} kg</p></div>
            <div class="card p-4"><p class="text-xs text-ink-500">{{ 'member.progress.fatChange' | translate }}</p><p class="font-display text-2xl font-bold text-amber-400" dir="ltr">{{ pr.bodyFatChange != null ? ((pr.bodyFatChange > 0 ? '+' : '') + (pr.bodyFatChange | num) + '%') : '—' }}</p></div>
          </div>
          <app-progress-charts [entries]="pr.entries" />
        } @else {
          <p class="card p-6 text-ink-400">{{ 'trainer.members.noProgress' | translate }}</p>
        }
      } @else {
        <app-spinner />
      }
    }
  `,
})
export class TrainerMemberDetailPage implements OnInit {
  private readonly api = inject(TrainerApiService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  readonly id = input.required<string>();
  private readonly routeData = inject(ActivatedRoute).snapshot.data;
  /** Route base for plan editors and the members list ('/trainer' or '/admin'). */
  protected readonly plansBase: string = this.routeData['plansBase'] ?? '/trainer';
  protected readonly membersPath: string = this.routeData['membersPath'] ?? '/trainer/members';
  protected readonly member = signal<MemberDetail | null>(null);
  protected readonly progress = signal<ProgressOverview | null>(null);
  protected readonly workoutPlans = signal<WorkoutPlanSummary[]>([]);
  protected readonly nutritionPlans = signal<NutritionPlanSummary[]>([]);

  ngOnInit(): void {
    const id = +this.id();
    const until = <T>() => takeUntilDestroyed<T>(this.destroyRef);
    this.api.getMember(id).pipe(until()).subscribe((m) => this.member.set(m));
    this.api.getMemberProgress(id).pipe(until()).subscribe((p) => this.progress.set(p));
    this.loadPlans();
  }

  async deleteWorkout(p: WorkoutPlanSummary): Promise<void> {
    if (!(await this.confirmDelete(p.title))) return;
    this.api.deleteWorkoutPlan(p.id).subscribe(() => { this.toast.successKey('trainer.plans.deleted'); this.loadPlans(); });
  }

  async deleteNutrition(p: NutritionPlanSummary): Promise<void> {
    if (!(await this.confirmDelete(p.title))) return;
    this.api.deleteNutritionPlan(p.id).subscribe(() => { this.toast.successKey('trainer.plans.deleted'); this.loadPlans(); });
  }

  private confirmDelete(title: string): Promise<boolean> {
    return this.confirm.confirm({
      title: this.translate.instant('trainer.plans.deleteTitle'),
      message: this.translate.instant('trainer.plans.deleteText', { title }),
      danger: true,
      confirmText: this.translate.instant('common.delete'),
    });
  }

  private loadPlans(): void {
    const memberProfileId = +this.id();
    this.api.getWorkoutPlans({ memberProfileId, pageSize: 50 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((r) => this.workoutPlans.set(r.items));
    this.api.getNutritionPlans({ memberProfileId, pageSize: 50 }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((r) => this.nutritionPlans.set(r.items));
  }
}
