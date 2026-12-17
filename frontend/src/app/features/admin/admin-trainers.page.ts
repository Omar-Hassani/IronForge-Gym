import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { TrainerAdmin } from '../../core/models/domain.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { PHONE_PATTERN, strongPassword } from '../../core/utils/form.utils';
import { DashHeaderComponent, ImageUploadComponent, ModalComponent } from '../../shared/components/dashboard.components';
import { IconComponent } from '../../shared/components/icon.component';
import { FieldErrorComponent } from '../../shared/components/ui.components';
import { AdminTableComponent, Column } from './shared/admin-table.component';
import { CrudPage } from './shared/crud-page';

const URL_PATTERN = /^https?:\/\/.+/i;

@Component({
  selector: 'app-admin-trainers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, IconComponent, DashHeaderComponent, ModalComponent, ImageUploadComponent, FieldErrorComponent, AdminTableComponent],
  template: `
    <app-dash-header [title]="'admin.nav.trainers' | translate" [subtitle]="'admin.trainers.subtitle' | translate">
      <button type="button" class="btn-primary" (click)="openCreate()"><app-icon name="plus" [size]="16" />{{ 'admin.trainers.new' | translate }}</button>
    </app-dash-header>

    <div class="mb-4 flex flex-wrap gap-2">
      <input type="search" class="form-control !w-64" [placeholder]="'admin.common.search' | translate" (input)="onSearch($any($event.target).value)" />
      <select class="form-control !w-40" (change)="setFilter('isActive', $any($event.target).value)">
        <option value="">{{ 'admin.common.all' | translate }}</option>
        <option value="true">{{ 'status.Active' | translate }}</option>
        <option value="false">{{ 'admin.common.inactive' | translate }}</option>
      </select>
    </div>

    <app-admin-table [columns]="columns" [rows]="result()?.items ?? []" [loading]="loading()" [page]="page()" [totalPages]="result()?.totalPages ?? 1"
                     [actions]="actions" (pageChange)="setPage($event)" />
    <ng-template #actions let-row>
      <a [routerLink]="['/trainers', row.id]" target="_blank" class="rounded p-1.5 text-ink-400 hover:bg-ink-800 hover:text-white" [title]="'admin.common.view' | translate"><app-icon name="eye" [size]="16" /></a>
      <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-ink-800 hover:text-white" (click)="openEdit(row)" [title]="'common.edit' | translate"><app-icon name="pencil" [size]="16" /></button>
      <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-red-500/10 hover:text-red-400" (click)="remove(row, row.fullName)" [title]="'common.delete' | translate"><app-icon name="trash" [size]="16" /></button>
    </ng-template>

    <app-modal [(open)]="modalOpen" [title]="(editing() ? 'admin.trainers.edit' : 'admin.trainers.new') | translate" size="lg">
      <form [formGroup]="form" (ngSubmit)="save()" class="grid gap-4 sm:grid-cols-2" novalidate>
        <div class="sm:col-span-2"><app-image-upload folder="trainers" [(url)]="photoUrl" /></div>
        <div><label class="form-label" for="t-first">{{ 'auth.firstName' | translate }} *</label><input id="t-first" class="form-control" formControlName="firstName" /><app-field-error [control]="form.controls.firstName" /></div>
        <div><label class="form-label" for="t-last">{{ 'auth.lastName' | translate }} *</label><input id="t-last" class="form-control" formControlName="lastName" /><app-field-error [control]="form.controls.lastName" /></div>
        @if (!editing()) {
          <div><label class="form-label" for="t-email">{{ 'auth.email' | translate }} *</label><input id="t-email" type="email" class="form-control" formControlName="email" dir="ltr" /><app-field-error [control]="form.controls.email" /></div>
          <div><label class="form-label" for="t-pass">{{ 'auth.password' | translate }} *</label><input id="t-pass" class="form-control" formControlName="password" dir="ltr" autocomplete="off" /><app-field-error [control]="form.controls.password" /></div>
        }
        <div><label class="form-label" for="t-phone">{{ 'auth.phone' | translate }}</label><input id="t-phone" class="form-control" formControlName="phoneNumber" dir="ltr" /><app-field-error [control]="form.controls.phoneNumber" /></div>
        <div><label class="form-label" for="t-spec">{{ 'admin.trainers.specialty' | translate }} *</label><input id="t-spec" class="form-control" formControlName="specialty" /><app-field-error [control]="form.controls.specialty" /></div>
        <div><label class="form-label" for="t-years">{{ 'trainers.yearsExperience' | translate }} *</label><input id="t-years" type="number" min="0" class="form-control" formControlName="yearsOfExperience" /><app-field-error [control]="form.controls.yearsOfExperience" /></div>
        <label class="flex items-center gap-3 self-end text-sm text-ink-300"><input type="checkbox" class="h-4 w-4 accent-brand-500" formControlName="isActive" />{{ 'admin.trainers.visible' | translate }}</label>
        <div class="sm:col-span-2"><label class="form-label" for="t-bio">{{ 'trainers.about' | translate }} *</label><textarea id="t-bio" rows="4" class="form-control" formControlName="bio"></textarea><app-field-error [control]="form.controls.bio" /></div>
        @for (s of socials; track s.key) {
          <div><label class="form-label" [for]="'t-' + s.key">{{ s.label }}</label><input [id]="'t-' + s.key" class="form-control" [formControlName]="s.key" placeholder="https://" dir="ltr" /><app-field-error [control]="form.get(s.key)" /></div>
        }
        @if (error()) { <p class="rounded-md bg-red-500/10 p-3 text-sm text-red-400 sm:col-span-2">{{ error() }}</p> }
        <div class="flex justify-end gap-3 sm:col-span-2">
          <button type="button" class="btn-ghost" (click)="modalOpen.set(false)">{{ 'common.cancel' | translate }}</button>
          <button type="submit" class="btn-primary" [disabled]="saving()">{{ 'common.save' | translate }}</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class AdminTrainersPage extends CrudPage<TrainerAdmin> {
  protected readonly resource = inject(AdminApiService).trainers;
  protected readonly entityKey = 'admin.entities.trainer';
  protected readonly photoUrl = signal<string | null>(null);
  protected readonly socials = [
    { key: 'instagramUrl', label: 'Instagram' }, { key: 'facebookUrl', label: 'Facebook' },
    { key: 'twitterUrl', label: 'X / Twitter' }, { key: 'youtubeUrl', label: 'YouTube' },
  ] as const;

  protected readonly columns: Column<TrainerAdmin>[] = [
    { header: '', value: (t) => t.photoUrl, type: 'image' },
    { header: 'admin.fields.name', value: (t) => t.fullName, type: 'strong', sub: (t) => t.email },
    { header: 'admin.trainers.specialty', value: (t) => t.specialty, hideSm: true },
    { header: 'trainers.yearsExperience', value: (t) => t.yearsOfExperience, hideSm: true },
    { header: 'admin.trainers.members', value: (t) => t.membersCount },
    { header: 'admin.trainers.classes', value: (t) => t.classesCount, hideSm: true },
    { header: 'status.Active', value: (t) => t.isActive, type: 'bool' },
  ];

  protected readonly form = inject(FormBuilder).group({
    firstName: ['', [Validators.required, Validators.maxLength(50)]],
    lastName: ['', [Validators.required, Validators.maxLength(50)]],
    email: [''],
    password: [''],
    phoneNumber: ['' as string | null, Validators.pattern(PHONE_PATTERN)],
    specialty: ['', [Validators.required, Validators.maxLength(100)]],
    yearsOfExperience: [1 as number | null, [Validators.required, Validators.min(0), Validators.max(60)]],
    bio: ['', [Validators.required, Validators.maxLength(2000)]],
    isActive: [true],
    instagramUrl: ['' as string | null, Validators.pattern(URL_PATTERN)],
    facebookUrl: ['' as string | null, Validators.pattern(URL_PATTERN)],
    twitterUrl: ['' as string | null, Validators.pattern(URL_PATTERN)],
    youtubeUrl: ['' as string | null, Validators.pattern(URL_PATTERN)],
  });

  protected patchForm(row: TrainerAdmin | null): void {
    const { email, password } = this.form.controls;
    email.setValidators(row ? [] : [Validators.required, Validators.email]);
    password.setValidators(row ? [] : [Validators.required, strongPassword]);
    email.updateValueAndValidity();
    password.updateValueAndValidity();
    this.photoUrl.set(row?.photoUrl ?? null);
    this.form.patchValue(row
      ? { firstName: row.firstName, lastName: row.lastName, phoneNumber: row.phoneNumber, specialty: row.specialty, yearsOfExperience: row.yearsOfExperience,
          bio: row.bio, isActive: row.isActive, instagramUrl: row.instagramUrl, facebookUrl: row.facebookUrl, twitterUrl: row.twitterUrl, youtubeUrl: row.youtubeUrl }
      : { yearsOfExperience: 1, isActive: true });
  }

  protected payload(): unknown {
    const v = this.form.getRawValue();
    const clean = (s: string | null | undefined) => (s?.trim() ? s.trim() : null);
    const body = {
      firstName: v.firstName, lastName: v.lastName, phoneNumber: clean(v.phoneNumber), specialty: v.specialty, yearsOfExperience: Number(v.yearsOfExperience),
      bio: v.bio, isActive: v.isActive, photoUrl: this.photoUrl(), instagramUrl: clean(v.instagramUrl), facebookUrl: clean(v.facebookUrl),
      twitterUrl: clean(v.twitterUrl), youtubeUrl: clean(v.youtubeUrl),
    };
    return this.editing() ? body : { ...body, email: v.email, password: v.password };
  }
}
