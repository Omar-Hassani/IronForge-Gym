import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { startWith } from 'rxjs';
import { Lookup } from '../../core/models/api.models';
import { getErrorMessage } from '../../core/http/interceptors';
import { Meal, NutritionPlan } from '../../core/models/domain.models';
import { NutritionPlanPayload, TrainerApiService } from '../../core/services/dashboard-api.services';
import { ToastService } from '../../core/services/ui.services';
import { applyServerErrors, validateForm } from '../../core/utils/form.utils';
import { DashHeaderComponent } from '../../shared/components/dashboard.components';
import { IconComponent } from '../../shared/components/icon.component';
import { FieldErrorComponent, SpinnerComponent } from '../../shared/components/ui.components';

const today = () => new Date().toISOString().slice(0, 10);

/** Create / edit a nutrition plan (meals with macros). Same routing contract as the workout editor. */
@Component({
  selector: 'app-nutrition-plan-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, IconComponent, DashHeaderComponent, FieldErrorComponent, SpinnerComponent],
  template: `
    <a [routerLink]="backLink()" class="mb-6 inline-flex items-center gap-2 text-sm text-ink-400 hover:text-brand-400">
      <app-icon name="arrow-left" [size]="16" [flip]="true" />{{ 'trainer.plans.backToMember' | translate }}
    </a>
    <app-dash-header [title]="(id() ? 'trainer.plans.editNutrition' : 'trainer.plans.newNutrition') | translate"
                     [subtitle]="memberName() ? ('trainer.plans.forMember' | translate: { name: memberName() }) : ''" />

    @if (loading()) {
      <app-spinner />
    } @else {
      <form [formGroup]="form" (ngSubmit)="save()" novalidate>
        <section class="card mb-6 grid gap-4 p-6 md:grid-cols-4">
          <div class="md:col-span-2">
            <label class="form-label" for="np-title">{{ 'trainer.plans.title' | translate }} *</label>
            <input id="np-title" class="form-control" formControlName="title" [placeholder]="'trainer.plans.nutritionPlaceholder' | translate" />
            <app-field-error [control]="form.controls.title" />
          </div>
          <div>
            <label class="form-label" for="np-cal">{{ 'nutrition.target' | translate }} (kcal)</label>
            <input id="np-cal" type="number" class="form-control" formControlName="dailyCalories" />
            <app-field-error [control]="form.controls.dailyCalories" />
          </div>
          <div>
            <label class="form-label" for="np-start">{{ 'member.subscription.start' | translate }} *</label>
            <input id="np-start" type="date" class="form-control" formControlName="startDate" />
          </div>
          @if (isAdmin) {
            <div class="md:col-span-4">
              <label class="form-label" for="np-trainer">{{ 'profile.trainer' | translate }} *</label>
              <select id="np-trainer" class="form-control md:w-80" formControlName="trainerId">
                <option [ngValue]="null">—</option>
                @for (t of trainers(); track t.id) { <option [ngValue]="t.id">{{ t.name }}</option> }
              </select>
              <app-field-error [control]="form.controls.trainerId" />
            </div>
          }
          <div class="md:col-span-3">
            <label class="form-label" for="np-notes">{{ 'progress.notes' | translate }}</label>
            <textarea id="np-notes" rows="2" class="form-control" formControlName="notes"></textarea>
          </div>
          <label class="flex cursor-pointer items-center gap-3 self-end rounded-lg border border-ink-700 p-3">
            <input type="checkbox" formControlName="isActive" class="h-5 w-5 accent-brand-500" />
            <span class="text-sm">
              <span class="block font-semibold text-white">{{ 'trainer.plans.active' | translate }}</span>
              <span class="text-xs text-ink-400">{{ 'trainer.plans.activeHint' | translate }}</span>
            </span>
          </label>
        </section>

        <!-- Live totals -->
        <div class="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          @for (t of totals(); track t.key) {
            <div class="card p-4">
              <p class="text-xs text-ink-500">{{ 'nutrition.' + t.key | translate }}</p>
              <p class="font-display text-2xl font-bold" [style.color]="t.color">{{ t.value }}<span class="ms-1 text-sm text-ink-400">{{ t.unit }}</span></p>
            </div>
          }
        </div>
        @if (calorieGap(); as gap) {
          <p class="mb-6 text-sm" [class]="Math.abs(gap) > 150 ? 'text-amber-400' : 'text-emerald-400'">
            {{ 'trainer.plans.calorieGap' | translate: { diff: (gap > 0 ? '+' : '') + gap } }}
          </p>
        }

        <div formArrayName="meals" class="space-y-4">
          @for (meal of meals.controls; track meal; let i = $index) {
            <section class="card p-5" [formGroupName]="i">
              <div class="mb-4 flex items-center gap-3">
                <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-500 text-sm font-bold text-white">{{ i + 1 }}</span>
                <input class="form-control flex-1" formControlName="name" [placeholder]="'trainer.plans.mealName' | translate" />
                <input type="time" class="form-control !w-32" formControlName="time" />
                <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-red-500/10 hover:text-red-400" (click)="meals.removeAt(i)" [attr.aria-label]="'common.delete' | translate">
                  <app-icon name="trash" [size]="16" />
                </button>
              </div>
              <textarea rows="2" class="form-control mb-3" formControlName="description" [placeholder]="'trainer.plans.mealDescription' | translate"></textarea>
              <app-field-error [control]="meal.get('description')" />
              <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
                <label class="text-xs text-ink-400">{{ 'nutrition.calories' | translate }}<input type="number" min="0" class="form-control" formControlName="calories" /></label>
                <label class="text-xs text-ink-400">{{ 'nutrition.protein' | translate }} (g)<input type="number" min="0" class="form-control" formControlName="proteinGrams" /></label>
                <label class="text-xs text-ink-400">{{ 'nutrition.carbs' | translate }} (g)<input type="number" min="0" class="form-control" formControlName="carbsGrams" /></label>
                <label class="text-xs text-ink-400">{{ 'nutrition.fat' | translate }} (g)<input type="number" min="0" class="form-control" formControlName="fatGrams" /></label>
              </div>
            </section>
          }
        </div>
        <button type="button" class="btn-outline mt-4" (click)="addMeal()"><app-icon name="plus" [size]="16" />{{ 'trainer.plans.addMeal' | translate }}</button>

        @if (error()) { <p class="mt-6 rounded-md bg-red-500/10 p-3 text-sm text-red-400" role="alert">{{ error() }}</p> }
        <div class="sticky bottom-0 mt-6 flex justify-end gap-3 border-t border-ink-800 bg-ink-950/95 py-4 backdrop-blur">
          <a [routerLink]="backLink()" class="btn-ghost">{{ 'common.cancel' | translate }}</a>
          <button type="submit" class="btn-primary" [disabled]="saving()">{{ 'trainer.plans.save' | translate }}</button>
        </div>
      </form>
    }
  `,
})
export class NutritionPlanEditorPage implements OnInit {
  private readonly api = inject(TrainerApiService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly membersPath: string = inject(ActivatedRoute).snapshot.data['membersPath'] ?? '/trainer/members';
  protected readonly Math = Math;

  readonly id = input<string>();
  readonly member = input<string>();

  /** Admins choose which trainer owns the plan (trainers always own their plans). */
  protected readonly isAdmin: boolean = inject(ActivatedRoute).snapshot.data['isAdmin'] === true;
  protected readonly trainers = signal<Lookup[]>([]);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly memberId = signal<number | null>(null);
  protected readonly memberName = signal('');
  protected readonly backLink = computed(() => (this.memberId() ? `${this.membersPath}/${this.memberId()}` : this.membersPath));

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(150)]],
    dailyCalories: [null as number | null, [Validators.min(800), Validators.max(10000)]],
    startDate: [today(), Validators.required],
    isActive: [true],
    notes: ['' as string | null, Validators.maxLength(2000)],
    trainerId: [null as number | null],
    meals: this.fb.array<FormGroup>([]),
  });

  get meals(): FormArray<FormGroup> {
    return this.form.controls.meals;
  }

  private readonly value = toSignal(this.form.valueChanges.pipe(startWith(this.form.value)), { initialValue: this.form.value });

  protected readonly totals = computed(() => {
    const meals = (this.value().meals ?? []) as Record<string, number>[];
    const sum = (k: string) => Math.round(meals.reduce((s, m) => s + (Number(m[k]) || 0), 0));
    return [
      { key: 'calories', value: sum('calories'), unit: 'kcal', color: '#ffffff' },
      { key: 'protein', value: sum('proteinGrams'), unit: 'g', color: '#7dd3fc' },
      { key: 'carbs', value: sum('carbsGrams'), unit: 'g', color: '#fcd34d' },
      { key: 'fat', value: sum('fatGrams'), unit: 'g', color: '#c4b5fd' },
    ];
  });

  /** Difference between the meals' total and the daily target (null when no target). */
  protected readonly calorieGap = computed(() => {
    const target = Number(this.value().dailyCalories);
    if (!target) return null;
    return this.totals()[0].value - target || null;
  });

  ngOnInit(): void {
    if (this.isAdmin) {
      this.form.controls.trainerId.addValidators(Validators.required);
      this.api.trainerLookup().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((t) => this.trainers.set(t));
    }
    const id = this.id();
    if (id) {
      this.api.getNutritionPlan(+id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (p) => this.fill(p),
        error: () => this.router.navigateByUrl(this.membersPath),
      });
    } else {
      const memberId = Number(this.member());
      if (!memberId) {
        this.router.navigateByUrl(this.membersPath);
        return;
      }
      this.memberId.set(memberId);
      this.api.getMember(memberId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((m) => {
        this.memberName.set(m.fullName);
        if (this.isAdmin && !this.form.controls.trainerId.value) this.form.controls.trainerId.setValue(m.assignedTrainerId);
      });
      ['breakfast', 'lunch', 'dinner'].forEach((k) => this.addMeal(this.translate.instant('trainer.plans.' + k)));
      this.loading.set(false);
    }
  }

  addMeal(name = ''): void {
    this.meals.push(this.mealGroup({ name }));
  }

  save(): void {
    this.error.set(null);
    if (!validateForm(this.form)) return;
    if (!this.meals.length) {
      this.error.set(this.translate.instant('trainer.plans.noMeals'));
      return;
    }
    const v = this.form.getRawValue();
    const payload: NutritionPlanPayload = {
      memberProfileId: this.memberId()!,
      trainerId: this.isAdmin ? this.form.controls.trainerId.value : undefined,
      title: v.title!,
      notes: v.notes || null,
      dailyCalories: v.dailyCalories ? Number(v.dailyCalories) : null,
      startDate: v.startDate!,
      isActive: !!v.isActive,
      meals: v.meals.map((m, i) => ({
        name: m['name'],
        time: m['time'] ? (m['time'].length === 5 ? m['time'] + ':00' : m['time']) : null,
        description: m['description'],
        calories: Number(m['calories']) || 0,
        proteinGrams: Number(m['proteinGrams']) || 0,
        carbsGrams: Number(m['carbsGrams']) || 0,
        fatGrams: Number(m['fatGrams']) || 0,
        order: i + 1,
      })),
    };

    const id = this.id();
    this.saving.set(true);
    (id ? this.api.updateNutritionPlan(+id, payload) : this.api.createNutritionPlan(payload)).subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.successKey('trainer.plans.saved');
        this.router.navigateByUrl(this.backLink());
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(applyServerErrors(this.form, err) ?? getErrorMessage(err, this.translate));
      },
    });
  }

  private fill(p: NutritionPlan): void {
    this.memberId.set(p.memberProfileId);
    this.memberName.set(p.memberName);
    this.form.patchValue({ trainerId: p.trainerId, title: p.title, dailyCalories: p.dailyCalories, startDate: p.startDate, isActive: p.isActive, notes: p.notes });
    this.meals.clear();
    p.meals.forEach((m) => this.meals.push(this.mealGroup(m)));
    this.loading.set(false);
  }

  private mealGroup(m: Partial<Meal>): FormGroup {
    return this.fb.group({
      name: [m.name ?? '', [Validators.required, Validators.maxLength(100)]],
      time: [m.time ? m.time.slice(0, 5) : ''],
      description: [m.description ?? '', [Validators.required, Validators.maxLength(1000)]],
      calories: [m.calories ?? 0, [Validators.required, Validators.min(0), Validators.max(5000)]],
      proteinGrams: [m.proteinGrams ?? 0, [Validators.min(0), Validators.max(500)]],
      carbsGrams: [m.carbsGrams ?? 0, [Validators.min(0), Validators.max(1000)]],
      fatGrams: [m.fatGrams ?? 0, [Validators.min(0), Validators.max(500)]],
    });
  }
}
