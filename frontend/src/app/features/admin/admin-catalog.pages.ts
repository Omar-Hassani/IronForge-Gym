import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { Lookup } from '../../core/models/api.models';
import {
  Exercise, GymClass, MUSCLE_GROUPS, MembershipPlan, PROGRAM_GOALS, PROGRAM_LEVELS, TrainingProgram, WEEK_DAYS,
} from '../../core/models/domain.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { DashHeaderComponent, ImageUploadComponent, ModalComponent } from '../../shared/components/dashboard.components';
import { IconComponent } from '../../shared/components/icon.component';
import { FieldErrorComponent } from '../../shared/components/ui.components';
import { AdminTableComponent, Column } from './shared/admin-table.component';
import { CrudPage } from './shared/crud-page';

const URL_PATTERN = /^(https?:\/\/|\/uploads\/).+/i;
const SHARED = [ReactiveFormsModule, TranslatePipe, IconComponent, DashHeaderComponent, ModalComponent, FieldErrorComponent, AdminTableComponent];

/** Standard row actions (edit / delete) shared by the catalog pages. */
const ACTIONS = `
  <ng-template #actions let-row>
    <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-ink-800 hover:text-white" (click)="openEdit(row)" [title]="'common.edit' | translate"><app-icon name="pencil" [size]="16" /></button>
    <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-red-500/10 hover:text-red-400" (click)="remove(row, row.name ?? row.title)" [title]="'common.delete' | translate"><app-icon name="trash" [size]="16" /></button>
  </ng-template>`;

const FORM_FOOTER = `
  @if (error()) { <p class="rounded-md bg-red-500/10 p-3 text-sm text-red-400 sm:col-span-2">{{ error() }}</p> }
  <div class="flex justify-end gap-3 sm:col-span-2">
    <button type="button" class="btn-ghost" (click)="modalOpen.set(false)">{{ 'common.cancel' | translate }}</button>
    <button type="submit" class="btn-primary" [disabled]="saving()">{{ 'common.save' | translate }}</button>
  </div>`;

// ================================================================== Membership plans

@Component({
  selector: 'app-admin-plans',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED],
  template: `
    <app-dash-header [title]="'admin.nav.plans' | translate" [subtitle]="'admin.plans.subtitle' | translate">
      <button type="button" class="btn-primary" (click)="openCreate()"><app-icon name="plus" [size]="16" />{{ 'admin.plans.new' | translate }}</button>
    </app-dash-header>
    <app-admin-table [columns]="columns" [rows]="result()?.items ?? []" [loading]="loading()" [actions]="actions" />
    ${ACTIONS}

    <app-modal [(open)]="modalOpen" [title]="(editing() ? 'admin.plans.edit' : 'admin.plans.new') | translate" size="lg">
      <form [formGroup]="form" (ngSubmit)="save()" class="grid gap-4 sm:grid-cols-2" novalidate>
        <div><label class="form-label" for="pl-name">{{ 'admin.fields.name' | translate }} *</label><input id="pl-name" class="form-control" formControlName="name" /><app-field-error [control]="form.controls.name" /></div>
        <div class="grid grid-cols-2 gap-3">
          <div><label class="form-label" for="pl-months">{{ 'admin.plans.months' | translate }} *</label><input id="pl-months" type="number" min="1" class="form-control" formControlName="durationInMonths" /><app-field-error [control]="form.controls.durationInMonths" /></div>
          <div><label class="form-label" for="pl-price">{{ 'admin.plans.price' | translate }} *</label><input id="pl-price" type="number" min="0" step="0.01" class="form-control" formControlName="price" /><app-field-error [control]="form.controls.price" /></div>
        </div>
        <div class="sm:col-span-2"><label class="form-label" for="pl-desc">{{ 'admin.fields.description' | translate }}</label><input id="pl-desc" class="form-control" formControlName="description" /></div>
        <div class="sm:col-span-2">
          <label class="form-label" for="pl-features">{{ 'admin.plans.features' | translate }}</label>
          <textarea id="pl-features" rows="5" class="form-control" formControlName="features" [placeholder]="'admin.plans.featuresHint' | translate"></textarea>
        </div>
        <div><label class="form-label" for="pl-order">{{ 'admin.plans.order' | translate }}</label><input id="pl-order" type="number" min="0" class="form-control" formControlName="displayOrder" /></div>
        <div class="flex flex-col justify-end gap-2 text-sm text-ink-300">
          <label class="flex items-center gap-3"><input type="checkbox" class="h-4 w-4 accent-brand-500" formControlName="isPopular" />{{ 'plans.popular' | translate }}</label>
          <label class="flex items-center gap-3"><input type="checkbox" class="h-4 w-4 accent-brand-500" formControlName="isActive" />{{ 'admin.common.visibleOnSite' | translate }}</label>
        </div>
        ${FORM_FOOTER}
      </form>
    </app-modal>
  `,
})
export class AdminPlansPage extends CrudPage<MembershipPlan> {
  protected readonly resource = inject(AdminApiService).plans;
  protected readonly entityKey = 'admin.entities.plan';

  protected readonly columns: Column<MembershipPlan>[] = [
    { header: 'admin.fields.name', value: (p) => p.name, type: 'strong', sub: (p) => p.description },
    { header: 'admin.plans.months', value: (p) => p.durationInMonths },
    { header: 'admin.plans.price', value: (p) => p.price, type: 'money' },
    { header: 'admin.plans.features', value: (p) => p.features.length, hideSm: true },
    { header: 'plans.popular', value: (p) => p.isPopular, type: 'bool', hideSm: true },
    { header: 'admin.common.visibleOnSite', value: (p) => p.isActive, type: 'bool' },
  ];

  protected readonly form = inject(FormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    description: ['' as string | null, Validators.maxLength(1000)],
    durationInMonths: [1 as number | null, [Validators.required, Validators.min(1), Validators.max(36)]],
    price: [0 as number | null, [Validators.required, Validators.min(0)]],
    features: [''],
    displayOrder: [0 as number | null],
    isPopular: [false],
    isActive: [true],
  });

  protected patchForm(p: MembershipPlan | null): void {
    this.form.patchValue(p
      ? { name: p.name, description: p.description, durationInMonths: p.durationInMonths, price: p.price, features: p.features.join('\n'),
          displayOrder: p.displayOrder, isPopular: p.isPopular, isActive: p.isActive }
      : { durationInMonths: 1, price: 0, displayOrder: (this.result()?.items.length ?? 0) + 1, isPopular: false, isActive: true });
  }

  protected payload(): unknown {
    const v = this.form.getRawValue();
    return {
      ...v, description: v.description || null, durationInMonths: Number(v.durationInMonths), price: Number(v.price), displayOrder: Number(v.displayOrder) || 0,
      features: (v.features ?? '').split('\n').map((f) => f.trim()).filter(Boolean),
    };
  }
}

// ================================================================== Training programs

@Component({
  selector: 'app-admin-programs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED, ImageUploadComponent],
  template: `
    <app-dash-header [title]="'admin.nav.programs' | translate" [subtitle]="'admin.programs.subtitle' | translate">
      <button type="button" class="btn-primary" (click)="openCreate()"><app-icon name="plus" [size]="16" />{{ 'admin.programs.new' | translate }}</button>
    </app-dash-header>
    <div class="mb-4 flex flex-wrap gap-2">
      <input type="search" class="form-control !w-64" [placeholder]="'admin.common.search' | translate" (input)="onSearch($any($event.target).value)" />
      <select class="form-control !w-44" (change)="setFilter('goal', $any($event.target).value)">
        <option value="">{{ 'admin.common.all' | translate }}</option>
        @for (g of goals; track g) { <option [value]="g">{{ 'enums.goal.' + g | translate }}</option> }
      </select>
    </div>
    <app-admin-table [columns]="columns" [rows]="result()?.items ?? []" [loading]="loading()" [page]="page()" [totalPages]="result()?.totalPages ?? 1"
                     [actions]="actions" (pageChange)="setPage($event)" />
    ${ACTIONS}

    <app-modal [(open)]="modalOpen" [title]="(editing() ? 'admin.programs.edit' : 'admin.programs.new') | translate" size="lg">
      <form [formGroup]="form" (ngSubmit)="save()" class="grid gap-4 sm:grid-cols-2" novalidate>
        <div class="sm:col-span-2"><app-image-upload folder="programs" shape="wide" [(url)]="imageUrl" /></div>
        <div class="sm:col-span-2"><label class="form-label" for="pr-name">{{ 'admin.fields.name' | translate }} *</label><input id="pr-name" class="form-control" formControlName="name" /><app-field-error [control]="form.controls.name" /></div>
        <div>
          <label class="form-label" for="pr-goal">{{ 'admin.programs.goal' | translate }}</label>
          <select id="pr-goal" class="form-control" formControlName="goal">@for (g of goals; track g) { <option [value]="g">{{ 'enums.goal.' + g | translate }}</option> }</select>
        </div>
        <div>
          <label class="form-label" for="pr-level">{{ 'programs.level' | translate }}</label>
          <select id="pr-level" class="form-control" formControlName="level">@for (l of levels; track l) { <option [value]="l">{{ 'enums.level.' + l | translate }}</option> }</select>
        </div>
        <div><label class="form-label" for="pr-weeks">{{ 'admin.programs.weeks' | translate }} *</label><input id="pr-weeks" type="number" min="1" class="form-control" formControlName="durationWeeks" /><app-field-error [control]="form.controls.durationWeeks" /></div>
        <div><label class="form-label" for="pr-sessions">{{ 'programs.sessionsPerWeek' | translate }} *</label><input id="pr-sessions" type="number" min="1" class="form-control" formControlName="sessionsPerWeek" /><app-field-error [control]="form.controls.sessionsPerWeek" /></div>
        <div class="sm:col-span-2"><label class="form-label" for="pr-desc">{{ 'admin.fields.description' | translate }} *</label><textarea id="pr-desc" rows="5" class="form-control" formControlName="description"></textarea><app-field-error [control]="form.controls.description" /></div>
        <label class="flex items-center gap-3 text-sm text-ink-300 sm:col-span-2"><input type="checkbox" class="h-4 w-4 accent-brand-500" formControlName="isActive" />{{ 'admin.common.visibleOnSite' | translate }}</label>
        ${FORM_FOOTER}
      </form>
    </app-modal>
  `,
})
export class AdminProgramsPage extends CrudPage<TrainingProgram> {
  protected readonly resource = inject(AdminApiService).programs;
  protected readonly entityKey = 'admin.entities.program';
  protected readonly goals = PROGRAM_GOALS;
  protected readonly levels = PROGRAM_LEVELS;
  protected readonly imageUrl = signal<string | null>(null);

  constructor() {
    super();
    this.filters.set({ includeInactive: true });
  }

  protected readonly columns: Column<TrainingProgram>[] = [
    { header: '', value: (p) => p.imageUrl, type: 'image' },
    { header: 'admin.fields.name', value: (p) => p.name, type: 'strong' },
    { header: 'admin.programs.goal', value: (p) => p.goal, type: 'translate', prefix: 'enums.goal.' },
    { header: 'programs.level', value: (p) => p.level, type: 'translate', prefix: 'enums.level.', hideSm: true },
    { header: 'admin.programs.weeks', value: (p) => p.durationWeeks, hideSm: true },
    { header: 'admin.common.visibleOnSite', value: (p) => p.isActive, type: 'bool' },
  ];

  protected readonly form = inject(FormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    goal: ['Bulking'],
    level: ['Beginner'],
    durationWeeks: [8 as number | null, [Validators.required, Validators.min(1), Validators.max(104)]],
    sessionsPerWeek: [4 as number | null, [Validators.required, Validators.min(1), Validators.max(14)]],
    description: ['', [Validators.required, Validators.maxLength(4000)]],
    isActive: [true],
  });

  protected patchForm(p: TrainingProgram | null): void {
    this.imageUrl.set(p?.imageUrl ?? null);
    this.form.patchValue(p ?? { goal: 'Bulking', level: 'Beginner', durationWeeks: 8, sessionsPerWeek: 4, isActive: true });
  }

  protected payload(): unknown {
    const v = this.form.getRawValue();
    return { ...v, durationWeeks: Number(v.durationWeeks), sessionsPerWeek: Number(v.sessionsPerWeek), imageUrl: this.imageUrl() };
  }
}

// ================================================================== Exercises

@Component({
  selector: 'app-admin-exercises',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED, ImageUploadComponent],
  template: `
    <app-dash-header [title]="'admin.nav.exercises' | translate" [subtitle]="'admin.exercises.subtitle' | translate">
      <button type="button" class="btn-primary" (click)="openCreate()"><app-icon name="plus" [size]="16" />{{ 'admin.exercises.new' | translate }}</button>
    </app-dash-header>
    <div class="mb-4 flex flex-wrap gap-2">
      <input type="search" class="form-control !w-64" [placeholder]="'admin.common.search' | translate" (input)="onSearch($any($event.target).value)" />
      <select class="form-control !w-44" (change)="setFilter('muscleGroup', $any($event.target).value)">
        <option value="">{{ 'admin.common.all' | translate }}</option>
        @for (m of muscles; track m) { <option [value]="m">{{ 'enums.muscle.' + m | translate }}</option> }
      </select>
    </div>
    <app-admin-table [columns]="columns" [rows]="result()?.items ?? []" [loading]="loading()" [page]="page()" [totalPages]="result()?.totalPages ?? 1"
                     [actions]="actions" (pageChange)="setPage($event)" />
    ${ACTIONS}

    <app-modal [(open)]="modalOpen" [title]="(editing() ? 'admin.exercises.edit' : 'admin.exercises.new') | translate" size="lg">
      <form [formGroup]="form" (ngSubmit)="save()" class="grid gap-4 sm:grid-cols-2" novalidate>
        <div class="sm:col-span-2"><app-image-upload folder="exercises" [(url)]="imageUrl" /></div>
        <div><label class="form-label" for="ex-name">{{ 'admin.fields.name' | translate }} *</label><input id="ex-name" class="form-control" formControlName="name" /><app-field-error [control]="form.controls.name" /></div>
        <div>
          <label class="form-label" for="ex-muscle">{{ 'admin.exercises.muscle' | translate }}</label>
          <select id="ex-muscle" class="form-control" formControlName="muscleGroup">@for (m of muscles; track m) { <option [value]="m">{{ 'enums.muscle.' + m | translate }}</option> }</select>
        </div>
        <div><label class="form-label" for="ex-eq">{{ 'admin.exercises.equipment' | translate }}</label><input id="ex-eq" class="form-control" formControlName="equipment" /></div>
        <div><label class="form-label" for="ex-video">{{ 'admin.exercises.video' | translate }}</label><input id="ex-video" class="form-control" formControlName="videoUrl" placeholder="https://youtube.com/..." dir="ltr" /><app-field-error [control]="form.controls.videoUrl" /></div>
        <div class="sm:col-span-2"><label class="form-label" for="ex-desc">{{ 'admin.fields.description' | translate }}</label><textarea id="ex-desc" rows="3" class="form-control" formControlName="description"></textarea></div>
        ${FORM_FOOTER}
      </form>
    </app-modal>
  `,
})
export class AdminExercisesPage extends CrudPage<Exercise> {
  protected readonly resource = inject(AdminApiService).exercises;
  protected readonly entityKey = 'admin.entities.exercise';
  protected readonly muscles = MUSCLE_GROUPS;
  protected readonly imageUrl = signal<string | null>(null);
  protected override pageSize = 15;

  protected readonly columns: Column<Exercise>[] = [
    { header: '', value: (e) => e.imageUrl, type: 'image' },
    { header: 'admin.fields.name', value: (e) => e.name, type: 'strong', sub: (e) => e.equipment },
    { header: 'admin.exercises.muscle', value: (e) => e.muscleGroup, type: 'translate', prefix: 'enums.muscle.' },
    { header: 'admin.exercises.video', value: (e) => (e.videoUrl ? '▶' : '—'), hideSm: true },
  ];

  protected readonly form = inject(FormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    muscleGroup: ['Chest'],
    equipment: ['' as string | null, Validators.maxLength(100)],
    videoUrl: ['' as string | null, Validators.pattern(URL_PATTERN)],
    description: ['' as string | null, Validators.maxLength(2000)],
  });

  protected patchForm(e: Exercise | null): void {
    this.imageUrl.set(e?.imageUrl ?? null);
    this.form.patchValue(e ?? { muscleGroup: 'Chest' });
  }

  protected payload(): unknown {
    const v = this.form.getRawValue();
    return { ...v, equipment: v.equipment || null, videoUrl: v.videoUrl || null, description: v.description || null, imageUrl: this.imageUrl() };
  }
}

// ================================================================== Classes

@Component({
  selector: 'app-admin-classes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [...SHARED],
  template: `
    <app-dash-header [title]="'admin.nav.classes' | translate" [subtitle]="'admin.classes.subtitle' | translate">
      <button type="button" class="btn-primary" (click)="openCreate()"><app-icon name="plus" [size]="16" />{{ 'admin.classes.new' | translate }}</button>
    </app-dash-header>
    <div class="mb-4 flex flex-wrap gap-2">
      <input type="search" class="form-control !w-64" [placeholder]="'admin.common.search' | translate" (input)="onSearch($any($event.target).value)" />
      <select class="form-control !w-40" (change)="setFilter('dayOfWeek', $any($event.target).value)">
        <option value="">{{ 'admin.classes.allDays' | translate }}</option>
        @for (d of days; track d) { <option [value]="d">{{ 'days.' + d | translate }}</option> }
      </select>
      <select class="form-control !w-44" (change)="setFilter('trainerId', $any($event.target).value)">
        <option value="">{{ 'admin.members.allTrainers' | translate }}</option>
        @for (t of trainers(); track t.id) { <option [value]="t.id">{{ t.name }}</option> }
      </select>
    </div>
    <app-admin-table [columns]="columns" [rows]="result()?.items ?? []" [loading]="loading()" [page]="page()" [totalPages]="result()?.totalPages ?? 1"
                     [actions]="actions" (pageChange)="setPage($event)" />
    ${ACTIONS}

    <app-modal [(open)]="modalOpen" [title]="(editing() ? 'admin.classes.edit' : 'admin.classes.new') | translate" size="lg">
      <form [formGroup]="form" (ngSubmit)="save()" class="grid gap-4 sm:grid-cols-2" novalidate>
        <div><label class="form-label" for="c-title">{{ 'admin.fields.title' | translate }} *</label><input id="c-title" class="form-control" formControlName="title" /><app-field-error [control]="form.controls.title" /></div>
        <div>
          <label class="form-label" for="c-trainer">{{ 'profile.trainer' | translate }} *</label>
          <select id="c-trainer" class="form-control" formControlName="trainerId">
            <option [ngValue]="null">—</option>
            @for (t of trainers(); track t.id) { <option [ngValue]="t.id">{{ t.name }}</option> }
          </select>
          <app-field-error [control]="form.controls.trainerId" />
        </div>
        <div>
          <label class="form-label" for="c-day">{{ 'admin.classes.day' | translate }}</label>
          <select id="c-day" class="form-control" formControlName="dayOfWeek">@for (d of days; track d) { <option [value]="d">{{ 'days.' + d | translate }}</option> }</select>
        </div>
        <div><label class="form-label" for="c-time">{{ 'admin.classes.time' | translate }} *</label><input id="c-time" type="time" class="form-control" formControlName="startTime" /><app-field-error [control]="form.controls.startTime" /></div>
        <div><label class="form-label" for="c-dur">{{ 'admin.classes.duration' | translate }} *</label><input id="c-dur" type="number" min="15" step="5" class="form-control" formControlName="durationMinutes" /><app-field-error [control]="form.controls.durationMinutes" /></div>
        <div><label class="form-label" for="c-cap">{{ 'admin.classes.capacity' | translate }} *</label><input id="c-cap" type="number" min="1" class="form-control" formControlName="capacity" /><app-field-error [control]="form.controls.capacity" /></div>
        <div><label class="form-label" for="c-loc">{{ 'admin.classes.location' | translate }}</label><input id="c-loc" class="form-control" formControlName="location" /></div>
        <label class="flex items-center gap-3 self-end text-sm text-ink-300"><input type="checkbox" class="h-4 w-4 accent-brand-500" formControlName="isActive" />{{ 'admin.common.visibleOnSite' | translate }}</label>
        <div class="sm:col-span-2"><label class="form-label" for="c-desc">{{ 'admin.fields.description' | translate }}</label><textarea id="c-desc" rows="2" class="form-control" formControlName="description"></textarea></div>
        ${FORM_FOOTER}
      </form>
    </app-modal>
  `,
})
export class AdminClassesPage extends CrudPage<GymClass> {
  private readonly api = inject(AdminApiService);
  protected readonly resource = this.api.classes;
  protected readonly entityKey = 'admin.entities.class';
  protected readonly days = WEEK_DAYS;
  protected readonly trainers = signal<Lookup[]>([]);
  protected override pageSize = 20;

  protected readonly columns: Column<GymClass>[] = [
    { header: 'admin.fields.title', value: (c) => c.title, type: 'strong', sub: (c) => c.location },
    { header: 'admin.classes.day', value: (c) => c.dayOfWeek, type: 'translate', prefix: 'days.' },
    { header: 'admin.classes.time', value: (c) => `${c.startTime.slice(0, 5)} – ${c.endTime.slice(0, 5)}`, ltr: true },
    { header: 'profile.trainer', value: (c) => c.trainerName, hideSm: true },
    { header: 'admin.classes.capacity', value: (c) => c.capacity, hideSm: true },
    { header: 'admin.common.visibleOnSite', value: (c) => c.isActive, type: 'bool' },
  ];

  protected readonly form = inject(FormBuilder).group({
    title: ['', [Validators.required, Validators.maxLength(100)]],
    trainerId: [null as number | null, Validators.required],
    dayOfWeek: ['Saturday'],
    startTime: ['18:00', Validators.required],
    durationMinutes: [60 as number | null, [Validators.required, Validators.min(15), Validators.max(240)]],
    capacity: [20 as number | null, [Validators.required, Validators.min(1), Validators.max(500)]],
    location: ['' as string | null, Validators.maxLength(100)],
    description: ['' as string | null, Validators.maxLength(1000)],
    isActive: [true],
  });

  constructor() {
    super();
    this.api.trainerLookup().pipe(takeUntilDestroyed()).subscribe((t) => this.trainers.set(t));
  }

  protected patchForm(c: GymClass | null): void {
    this.form.patchValue(c
      ? { ...c, startTime: c.startTime.slice(0, 5) }
      : { dayOfWeek: 'Saturday', startTime: '18:00', durationMinutes: 60, capacity: 20, isActive: true });
  }

  protected payload(): unknown {
    const v = this.form.getRawValue();
    return {
      ...v, startTime: `${v.startTime}:00`.slice(0, 8), durationMinutes: Number(v.durationMinutes), capacity: Number(v.capacity),
      location: v.location || null, description: v.description || null,
    };
  }
}
