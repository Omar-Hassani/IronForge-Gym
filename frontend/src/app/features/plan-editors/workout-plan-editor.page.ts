import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Subject, debounceTime, switchMap } from 'rxjs';
import { Lookup } from '../../core/models/api.models';
import { getErrorMessage } from '../../core/http/interceptors';
import { DayOfWeek, Exercise, MUSCLE_GROUPS, WEEK_DAYS, WorkoutPlan } from '../../core/models/domain.models';
import { TrainerApiService, WorkoutPlanPayload } from '../../core/services/dashboard-api.services';
import { ToastService } from '../../core/services/ui.services';
import { applyServerErrors, validateForm } from '../../core/utils/form.utils';
import { DashHeaderComponent, ModalComponent } from '../../shared/components/dashboard.components';
import { IconComponent } from '../../shared/components/icon.component';
import { FieldErrorComponent, ImgComponent, SpinnerComponent } from '../../shared/components/ui.components';
import { ImageUrlPipe } from '../../shared/pipes/format.pipes';

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Create / edit a weekly workout plan: days -> exercises picked from the exercise library.
 * Routes: `workout-plans/new?member=ID` and `workout-plans/:id`. `data.membersPath` = where to return.
 */
@Component({
  selector: 'app-workout-plan-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, IconComponent, DashHeaderComponent, ModalComponent, FieldErrorComponent,
    SpinnerComponent, ImgComponent, ImageUrlPipe],
  template: `
    <a [routerLink]="backLink()" class="mb-6 inline-flex items-center gap-2 text-sm text-ink-400 hover:text-brand-400">
      <app-icon name="arrow-left" [size]="16" [flip]="true" />{{ 'trainer.plans.backToMember' | translate }}
    </a>
    <app-dash-header [title]="(id() ? 'trainer.plans.editWorkout' : 'trainer.plans.newWorkout') | translate"
                     [subtitle]="memberName() ? ('trainer.plans.forMember' | translate: { name: memberName() }) : ''" />

    @if (loading()) {
      <app-spinner />
    } @else {
      <form [formGroup]="form" (ngSubmit)="save()" novalidate>
        <!-- Plan details -->
        <section class="card mb-6 grid gap-4 p-6 md:grid-cols-4">
          <div class="md:col-span-2">
            <label class="form-label" for="wp-title">{{ 'trainer.plans.title' | translate }} *</label>
            <input id="wp-title" class="form-control" formControlName="title" [placeholder]="'trainer.plans.titlePlaceholder' | translate" />
            <app-field-error [control]="form.controls.title" />
          </div>
          <div>
            <label class="form-label" for="wp-start">{{ 'member.subscription.start' | translate }} *</label>
            <input id="wp-start" type="date" class="form-control" formControlName="startDate" />
            <app-field-error [control]="form.controls.startDate" />
          </div>
          <div>
            <label class="form-label" for="wp-end">{{ 'member.subscription.end' | translate }}</label>
            <input id="wp-end" type="date" class="form-control" formControlName="endDate" />
          </div>
          @if (isAdmin) {
            <div class="md:col-span-4">
              <label class="form-label" for="wp-trainer">{{ 'profile.trainer' | translate }} *</label>
              <select id="wp-trainer" class="form-control md:w-80" formControlName="trainerId">
                <option [ngValue]="null">—</option>
                @for (t of trainers(); track t.id) { <option [ngValue]="t.id">{{ t.name }}</option> }
              </select>
              <app-field-error [control]="form.controls.trainerId" />
            </div>
          }
          <div class="md:col-span-3">
            <label class="form-label" for="wp-notes">{{ 'progress.notes' | translate }}</label>
            <textarea id="wp-notes" rows="2" class="form-control" formControlName="notes"></textarea>
          </div>
          <label class="flex cursor-pointer items-center gap-3 self-end rounded-lg border border-ink-700 p-3">
            <input type="checkbox" formControlName="isActive" class="h-5 w-5 accent-brand-500" />
            <span class="text-sm">
              <span class="block font-semibold text-white">{{ 'trainer.plans.active' | translate }}</span>
              <span class="text-xs text-ink-400">{{ 'trainer.plans.activeHint' | translate }}</span>
            </span>
          </label>
        </section>

        <!-- Add day -->
        <div class="mb-4 flex flex-wrap items-center gap-2">
          <span class="text-sm font-semibold text-ink-300">{{ 'trainer.plans.addDay' | translate }}:</span>
          @for (d of availableDays(); track d) {
            <button type="button" class="btn-outline btn-sm" (click)="addDay(d)"><app-icon name="plus" [size]="12" />{{ 'days.' + d | translate }}</button>
          } @empty {
            <span class="text-sm text-ink-500">{{ 'trainer.plans.allDaysAdded' | translate }}</span>
          }
        </div>

        <!-- Days -->
        <div formArrayName="days" class="space-y-5">
          @for (day of days.controls; track day; let di = $index) {
            <section class="card overflow-hidden" [formGroupName]="di">
              <div class="flex flex-wrap items-center gap-3 border-b border-ink-700 bg-ink-850 px-5 py-3">
                <span class="badge bg-brand-500 text-white">{{ 'days.' + day.value.dayOfWeek | translate }}</span>
                <input class="form-control !w-auto flex-1 !py-1.5" formControlName="title" [placeholder]="'trainer.plans.dayTitlePlaceholder' | translate" />
                <label class="flex cursor-pointer items-center gap-2 text-sm text-ink-300">
                  <input type="checkbox" formControlName="isRestDay" class="h-4 w-4 accent-brand-500" />{{ 'member.workout.restDay' | translate }}
                </label>
                <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-red-500/10 hover:text-red-400" (click)="removeDay(di)" [attr.aria-label]="'common.delete' | translate">
                  <app-icon name="trash" [size]="16" />
                </button>
              </div>

              @if (!day.value.isRestDay) {
                <div class="p-4" formArrayName="exercises">
                  @for (ex of exercisesOf(di).controls; track ex; let ei = $index) {
                    <div class="mb-3 grid items-center gap-3 rounded-lg border border-ink-700 bg-ink-900 p-3 md:grid-cols-[auto_1fr_repeat(3,80px)_1fr_auto]" [formGroupName]="ei">
                      <div class="flex flex-col">
                        <button type="button" class="text-ink-500 hover:text-white disabled:opacity-30" [disabled]="ei === 0" (click)="move(di, ei, -1)" aria-label="Up">▲</button>
                        <button type="button" class="text-ink-500 hover:text-white disabled:opacity-30" [disabled]="ei === exercisesOf(di).length - 1" (click)="move(di, ei, 1)" aria-label="Down">▼</button>
                      </div>
                      <div class="min-w-0">
                        <p class="truncate font-semibold text-white">{{ ex.value.exerciseName }}</p>
                        <p class="text-xs text-ink-500">{{ 'enums.muscle.' + ex.value.muscleGroup | translate }}</p>
                      </div>
                      <label class="text-xs text-ink-400">{{ 'plans.sets' | translate }}<input type="number" min="1" max="20" class="form-control !py-1.5" formControlName="sets" /></label>
                      <label class="text-xs text-ink-400">{{ 'plans.reps' | translate }}<input class="form-control !py-1.5" formControlName="reps" dir="ltr" /></label>
                      <label class="text-xs text-ink-400">{{ 'plans.rest' | translate }} (s)<input type="number" min="0" max="900" step="15" class="form-control !py-1.5" formControlName="restSeconds" /></label>
                      <label class="text-xs text-ink-400">{{ 'progress.notes' | translate }}<input class="form-control !py-1.5" formControlName="notes" /></label>
                      <button type="button" class="justify-self-end rounded p-1.5 text-ink-400 hover:bg-red-500/10 hover:text-red-400" (click)="removeExercise(di, ei)" [attr.aria-label]="'common.delete' | translate">
                        <app-icon name="x" [size]="16" />
                      </button>
                    </div>
                  } @empty {
                    <p class="mb-3 text-sm text-amber-400">{{ 'trainer.plans.dayNeedsExercise' | translate }}</p>
                  }
                  <button type="button" class="btn-ghost btn-sm" (click)="openPicker(di)"><app-icon name="plus" [size]="14" />{{ 'trainer.plans.addExercise' | translate }}</button>
                </div>
              }
            </section>
          } @empty {
            <div class="card border-dashed p-10 text-center text-ink-400">{{ 'trainer.plans.noDays' | translate }}</div>
          }
        </div>

        @if (error()) { <p class="mt-6 rounded-md bg-red-500/10 p-3 text-sm text-red-400" role="alert">{{ error() }}</p> }
        <div class="sticky bottom-0 mt-6 flex justify-end gap-3 border-t border-ink-800 bg-ink-950/95 py-4 backdrop-blur">
          <a [routerLink]="backLink()" class="btn-ghost">{{ 'common.cancel' | translate }}</a>
          <button type="submit" class="btn-primary" [disabled]="saving()">{{ 'trainer.plans.save' | translate }}</button>
        </div>
      </form>
    }

    <!-- Exercise picker -->
    <app-modal [(open)]="pickerOpen" [title]="'trainer.plans.pickExercise' | translate" size="lg">
      <div class="mb-4 flex flex-col gap-3 sm:flex-row">
        <input type="search" class="form-control" [placeholder]="'trainer.plans.searchExercise' | translate" (input)="setSearch($any($event.target).value)" />
        <select class="form-control sm:w-48" (change)="setMuscle($any($event.target).value)">
          <option value="">{{ 'common.all' | translate }}</option>
          @for (m of muscles; track m) { <option [value]="m">{{ 'enums.muscle.' + m | translate }}</option> }
        </select>
      </div>
      <div class="max-h-[55vh] space-y-2 overflow-y-auto">
        @for (e of library(); track e.id) {
          <button type="button" class="flex w-full items-center gap-3 rounded-lg border border-ink-700 p-2 text-start transition hover:border-brand-500 hover:bg-ink-850" (click)="pick(e)">
            <div class="h-12 w-12 shrink-0 overflow-hidden rounded"><app-img [src]="e.imageUrl | imageUrl" [alt]="e.name" /></div>
            <div class="min-w-0 flex-1">
              <p class="font-semibold text-white">{{ e.name }}</p>
              <p class="text-xs text-ink-400">{{ 'enums.muscle.' + e.muscleGroup | translate }}@if (e.equipment) { · {{ e.equipment }} }</p>
            </div>
            <app-icon name="plus" class="text-brand-400" />
          </button>
        } @empty {
          <p class="py-6 text-center text-ink-500">{{ 'trainer.plans.noExercises' | translate }}</p>
        }
      </div>
    </app-modal>
  `,
})
export class WorkoutPlanEditorPage implements OnInit {
  private readonly api = inject(TrainerApiService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly membersPath: string = inject(ActivatedRoute).snapshot.data['membersPath'] ?? '/trainer/members';

  readonly id = input<string>();
  readonly member = input<string>();

  /** Admins choose which trainer owns the plan (trainers always own their plans). */
  protected readonly isAdmin: boolean = inject(ActivatedRoute).snapshot.data['isAdmin'] === true;
  protected readonly trainers = signal<Lookup[]>([]);

  protected readonly muscles = MUSCLE_GROUPS;
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly memberId = signal<number | null>(null);
  protected readonly memberName = signal('');
  protected readonly backLink = computed(() => (this.memberId() ? `${this.membersPath}/${this.memberId()}` : this.membersPath));

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(150)]],
    startDate: [today(), Validators.required],
    endDate: [null as string | null],
    isActive: [true],
    notes: ['' as string | null, Validators.maxLength(2000)],
    trainerId: [null as number | null],
    days: this.fb.array<FormGroup>([]),
  });

  private readonly dayKeys = signal<DayOfWeek[]>([]);
  protected readonly availableDays = computed(() => WEEK_DAYS.filter((d) => !this.dayKeys().includes(d)));

  // Exercise picker
  protected readonly pickerOpen = signal(false);
  private readonly pickerDay = signal(0);
  protected readonly library = signal<Exercise[]>([]);
  private readonly query$ = new Subject<{ search: string; muscleGroup: string }>();
  private query = { search: '', muscleGroup: '' };

  get days(): FormArray<FormGroup> {
    return this.form.controls.days;
  }

  exercisesOf(dayIndex: number): FormArray<FormGroup> {
    return this.days.at(dayIndex).get('exercises') as FormArray<FormGroup>;
  }

  constructor() {
    this.query$.pipe(debounceTime(250), switchMap((q) => this.api.getExercises({ ...q, pageSize: 100 })), takeUntilDestroyed())
      .subscribe((r) => this.library.set(r.items));
  }

  ngOnInit(): void {
    if (this.isAdmin) {
      this.form.controls.trainerId.addValidators(Validators.required);
      this.api.trainerLookup().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((t) => this.trainers.set(t));
    }
    const id = this.id();
    if (id) {
      this.api.getWorkoutPlan(+id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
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
      this.loading.set(false);
    }
  }

  addDay(dayOfWeek: DayOfWeek): void {
    this.insertDay(this.dayGroup({ dayOfWeek, title: '', isRestDay: false, exercises: [] }));
  }

  removeDay(index: number): void {
    this.days.removeAt(index);
    this.syncDayKeys();
  }

  removeExercise(di: number, ei: number): void {
    this.exercisesOf(di).removeAt(ei);
  }

  move(di: number, ei: number, delta: number): void {
    const arr = this.exercisesOf(di);
    const ctrl = arr.at(ei);
    arr.removeAt(ei);
    arr.insert(ei + delta, ctrl);
  }

  openPicker(dayIndex: number): void {
    this.pickerDay.set(dayIndex);
    this.pickerOpen.set(true);
    if (!this.library().length) this.query$.next(this.query);
  }

  setSearch(search: string): void { this.query = { ...this.query, search }; this.query$.next(this.query); }
  setMuscle(muscleGroup: string): void { this.query = { ...this.query, muscleGroup }; this.query$.next(this.query); }

  pick(e: Exercise): void {
    this.exercisesOf(this.pickerDay()).push(this.exerciseGroup({ exerciseId: e.id, exerciseName: e.name, muscleGroup: e.muscleGroup }));
    this.toast.success(this.translate.instant('trainer.plans.exerciseAdded', { name: e.name }));
  }

  save(): void {
    this.error.set(null);
    if (!validateForm(this.form)) return;
    if (!this.days.length) {
      this.error.set(this.translate.instant('trainer.plans.noDays'));
      return;
    }
    const v = this.form.getRawValue();
    const emptyDay = v.days.find((d) => !d['isRestDay'] && !d['exercises'].length);
    if (emptyDay) {
      this.error.set(this.translate.instant('trainer.plans.dayEmptyError', { day: this.translate.instant('days.' + emptyDay['dayOfWeek']) }));
      return;
    }

    const payload: WorkoutPlanPayload = {
      memberProfileId: this.memberId()!,
      trainerId: this.isAdmin ? this.form.controls.trainerId.value : undefined,
      title: v.title!,
      notes: v.notes || null,
      startDate: v.startDate!,
      endDate: v.endDate || null,
      isActive: !!v.isActive,
      days: v.days.map((d) => ({
        dayOfWeek: d['dayOfWeek'],
        title: d['title'] || this.translate.instant('days.' + d['dayOfWeek']),
        isRestDay: d['isRestDay'],
        exercises: d['isRestDay'] ? [] : d['exercises'].map((e: Record<string, unknown>, i: number) => ({
          exerciseId: e['exerciseId'] as number,
          sets: Number(e['sets']),
          reps: String(e['reps']),
          restSeconds: Number(e['restSeconds']),
          notes: (e['notes'] as string) || null,
          order: i + 1,
        })),
      })),
    };

    const id = this.id();
    this.saving.set(true);
    (id ? this.api.updateWorkoutPlan(+id, payload) : this.api.createWorkoutPlan(payload)).subscribe({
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

  // ------------------------------------------------------------------ helpers

  private fill(p: WorkoutPlan): void {
    this.memberId.set(p.memberProfileId);
    this.memberName.set(p.memberName);
    this.form.patchValue({ trainerId: p.trainerId, title: p.title, startDate: p.startDate, endDate: p.endDate, isActive: p.isActive, notes: p.notes });
    this.days.clear();
    for (const d of p.days) this.insertDay(this.dayGroup(d));
    this.loading.set(false);
  }

  private dayGroup(d: { dayOfWeek: DayOfWeek; title: string; isRestDay: boolean; exercises: object[] }): FormGroup {
    return this.fb.group({
      dayOfWeek: [d.dayOfWeek],
      title: [d.title, Validators.maxLength(100)],
      isRestDay: [d.isRestDay],
      exercises: this.fb.array(d.exercises.map((e) => this.exerciseGroup(e as Partial<Record<string, unknown>>))),
    });
  }

  private exerciseGroup(e: Partial<Record<string, unknown>>): FormGroup {
    return this.fb.group({
      exerciseId: [e['exerciseId']],
      exerciseName: [e['exerciseName']],
      muscleGroup: [e['muscleGroup']],
      sets: [e['sets'] ?? 3, [Validators.required, Validators.min(1), Validators.max(20)]],
      reps: [e['reps'] ?? '8-12', [Validators.required, Validators.maxLength(20)]],
      restSeconds: [e['restSeconds'] ?? 90, [Validators.required, Validators.min(0), Validators.max(900)]],
      notes: [e['notes'] ?? '', Validators.maxLength(500)],
    });
  }

  /** Keeps days ordered Saturday → Friday. */
  private insertDay(group: FormGroup): void {
    const order = (d: DayOfWeek) => WEEK_DAYS.indexOf(d);
    const target = order(group.value.dayOfWeek);
    const index = this.days.controls.findIndex((c) => order(c.value.dayOfWeek) > target);
    if (index === -1) this.days.push(group);
    else this.days.insert(index, group);
    this.syncDayKeys();
  }

  private syncDayKeys(): void {
    this.dayKeys.set(this.days.controls.map((c) => c.value.dayOfWeek));
  }
}
