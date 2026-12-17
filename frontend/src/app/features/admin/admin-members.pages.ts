import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Lookup } from '../../core/models/api.models';
import { FITNESS_GOALS } from '../../core/models/domain.models';
import { AdminApiService, MemberListItem } from '../../core/services/admin-api.service';
import { PHONE_PATTERN, strongPassword } from '../../core/utils/form.utils';
import { DashHeaderComponent, ModalComponent } from '../../shared/components/dashboard.components';
import { IconComponent } from '../../shared/components/icon.component';
import { FieldErrorComponent } from '../../shared/components/ui.components';
import { TrainerMemberDetailPage } from '../trainer/trainer-members.pages';
import { SubscriptionManagerComponent } from './admin-billing.pages';
import { AdminTableComponent, Column } from './shared/admin-table.component';
import { CrudPage } from './shared/crud-page';

// ================================================================== Members list

@Component({
  selector: 'app-admin-members',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FormsModule, RouterLink, TranslatePipe, IconComponent, DashHeaderComponent, ModalComponent, FieldErrorComponent, AdminTableComponent],
  template: `
    <app-dash-header [title]="'admin.nav.members' | translate" [subtitle]="'admin.members.subtitle' | translate">
      <button type="button" class="btn-primary" (click)="openCreate()"><app-icon name="user-plus" [size]="16" />{{ 'admin.members.new' | translate }}</button>
    </app-dash-header>

    <div class="mb-4 flex flex-wrap gap-2">
      <input type="search" class="form-control !w-64" [placeholder]="'admin.common.search' | translate" (input)="onSearch($any($event.target).value)" />
      <select class="form-control !w-44" (change)="setFilter('membershipState', $any($event.target).value)">
        <option value="">{{ 'admin.members.allStates' | translate }}</option>
        @for (s of states; track s) { <option [value]="s">{{ 'status.' + s | translate }}</option> }
      </select>
      <select class="form-control !w-44" (change)="setFilter('trainerId', $any($event.target).value)">
        <option value="">{{ 'admin.members.allTrainers' | translate }}</option>
        @for (t of trainers(); track t.id) { <option [value]="t.id">{{ t.name }}</option> }
      </select>
      <select class="form-control !w-40" (change)="setFilter('isActive', $any($event.target).value)">
        <option value="">{{ 'admin.members.anyAccount' | translate }}</option>
        <option value="true">{{ 'admin.members.activeAccounts' | translate }}</option>
        <option value="false">{{ 'admin.members.disabledAccounts' | translate }}</option>
      </select>
    </div>

    <app-admin-table [columns]="columns" [rows]="result()?.items ?? []" [loading]="loading()" [page]="page()" [totalPages]="result()?.totalPages ?? 1"
                     [actions]="actions" (pageChange)="setPage($event)" />
    <ng-template #actions let-row>
      <a [routerLink]="[row.id]" class="rounded p-1.5 text-ink-400 hover:bg-ink-800 hover:text-white" [title]="'admin.common.view' | translate"><app-icon name="eye" [size]="16" /></a>
      <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-ink-800 hover:text-white" (click)="openEdit(row)" [title]="'common.edit' | translate"><app-icon name="pencil" [size]="16" /></button>
      <button type="button" class="rounded p-1.5 hover:bg-ink-800" [class]="row.isActive ? 'text-ink-400 hover:text-amber-400' : 'text-amber-400'" (click)="toggleActive(row)"
              [title]="(row.isActive ? 'admin.members.disable' : 'admin.members.enable') | translate"><app-icon name="lock" [size]="16" /></button>
      <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-red-500/10 hover:text-red-400" (click)="remove(row, row.fullName)" [title]="'common.delete' | translate"><app-icon name="trash" [size]="16" /></button>
    </ng-template>

    <app-modal [(open)]="modalOpen" [title]="(editing() ? 'admin.members.edit' : 'admin.members.new') | translate" size="lg">
      <form [formGroup]="form" (ngSubmit)="save()" class="grid gap-4 sm:grid-cols-2" novalidate>
        <div><label class="form-label" for="m-first">{{ 'auth.firstName' | translate }} *</label><input id="m-first" class="form-control" formControlName="firstName" /><app-field-error [control]="form.controls.firstName" /></div>
        <div><label class="form-label" for="m-last">{{ 'auth.lastName' | translate }} *</label><input id="m-last" class="form-control" formControlName="lastName" /><app-field-error [control]="form.controls.lastName" /></div>
        @if (!editing()) {
          <div><label class="form-label" for="m-email">{{ 'auth.email' | translate }} *</label><input id="m-email" type="email" class="form-control" formControlName="email" dir="ltr" /><app-field-error [control]="form.controls.email" /></div>
          <div><label class="form-label" for="m-pass">{{ 'auth.password' | translate }} *</label><input id="m-pass" type="text" class="form-control" formControlName="password" dir="ltr" autocomplete="off" /><app-field-error [control]="form.controls.password" /></div>
        }
        <div><label class="form-label" for="m-phone">{{ 'auth.phone' | translate }}</label><input id="m-phone" class="form-control" formControlName="phoneNumber" dir="ltr" /><app-field-error [control]="form.controls.phoneNumber" /></div>
        <div>
          <label class="form-label" for="m-trainer">{{ 'profile.trainer' | translate }}</label>
          <select id="m-trainer" class="form-control" formControlName="assignedTrainerId">
            <option [ngValue]="null">—</option>
            @for (t of trainers(); track t.id) { <option [ngValue]="t.id">{{ t.name }}</option> }
          </select>
        </div>
        <div>
          <label class="form-label" for="m-goal">{{ 'profile.goal' | translate }}</label>
          <select id="m-goal" class="form-control" formControlName="goal">
            <option [ngValue]="null">—</option>
            @for (g of goals; track g) { <option [value]="g">{{ 'enums.fitnessGoal.' + g | translate }}</option> }
          </select>
        </div>
        <div>
          <label class="form-label" for="m-gender">{{ 'profile.gender' | translate }}</label>
          <select id="m-gender" class="form-control" formControlName="gender">
            <option [ngValue]="null">—</option>
            <option value="Male">{{ 'enums.gender.Male' | translate }}</option>
            <option value="Female">{{ 'enums.gender.Female' | translate }}</option>
          </select>
        </div>
        <div><label class="form-label" for="m-dob">{{ 'profile.dateOfBirth' | translate }}</label><input id="m-dob" type="date" class="form-control" formControlName="dateOfBirth" /><app-field-error [control]="form.controls.dateOfBirth" /></div>
        <div class="grid grid-cols-2 gap-3">
          <div><label class="form-label" for="m-height">{{ 'profile.height' | translate }}</label><input id="m-height" type="number" class="form-control" formControlName="heightCm" /></div>
          <div><label class="form-label" for="m-weight">{{ 'progress.weight' | translate }}</label><input id="m-weight" type="number" step="0.1" class="form-control" formControlName="weightKg" /></div>
        </div>
        @if (editing()) {
          <label class="flex items-center gap-3 text-sm text-ink-300 sm:col-span-2"><input type="checkbox" class="h-4 w-4 accent-brand-500" formControlName="isActive" />{{ 'admin.members.accountActive' | translate }}</label>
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
export class AdminMembersPage extends CrudPage<MemberListItem> {
  private readonly api = inject(AdminApiService);
  protected readonly resource = this.api.members;
  protected readonly entityKey = 'admin.entities.member';
  protected readonly goals = FITNESS_GOALS;
  protected readonly states = ['Active', 'Pending', 'Expired', 'None'];
  protected readonly trainers = signal<Lookup[]>([]);

  protected readonly columns: Column<MemberListItem>[] = [
    { header: 'admin.fields.member', value: (m) => m.fullName, type: 'strong', sub: (m) => m.email },
    { header: 'profile.trainer', value: (m) => m.assignedTrainerName, hideSm: true },
    { header: 'admin.fields.membership', value: (m) => m.membershipState, type: 'status' },
    { header: 'member.subscription.plan', value: (m) => m.currentPlanName, hideSm: true },
    { header: 'admin.members.joined', value: (m) => m.joinedAt, type: 'date', hideSm: true },
    { header: 'admin.members.account', value: (m) => m.isActive, type: 'bool' },
  ];

  protected readonly form = inject(FormBuilder).group({
    firstName: ['', [Validators.required, Validators.maxLength(50)]],
    lastName: ['', [Validators.required, Validators.maxLength(50)]],
    email: ['', [Validators.email]],
    password: [''],
    phoneNumber: ['' as string | null, Validators.pattern(PHONE_PATTERN)],
    assignedTrainerId: [null as number | null],
    goal: [null as string | null],
    gender: [null as string | null],
    dateOfBirth: [null as string | null],
    heightCm: [null as number | null, [Validators.min(80), Validators.max(260)]],
    weightKg: [null as number | null, [Validators.min(20), Validators.max(400)]],
    isActive: [true],
  });

  constructor() {
    super();
    this.api.trainerLookup().pipe(takeUntilDestroyed()).subscribe((t) => this.trainers.set(t));
  }

  protected patchForm(row: MemberListItem | null): void {
    const { email, password } = this.form.controls;
    // Email & password are only required (and editable) when creating.
    email.setValidators(row ? [] : [Validators.required, Validators.email]);
    password.setValidators(row ? [] : [Validators.required, strongPassword]);
    email.updateValueAndValidity();
    password.updateValueAndValidity();
    this.form.patchValue({ isActive: true });
    if (!row) return;
    this.api.getMember(row.id).subscribe((m) => this.form.patchValue({
      firstName: m.firstName, lastName: m.lastName, phoneNumber: m.phoneNumber, assignedTrainerId: m.assignedTrainerId, goal: m.goal,
      gender: m.gender, dateOfBirth: m.dateOfBirth, heightCm: m.heightCm, weightKg: m.weightKg, isActive: m.isActive,
    }));
  }

  protected payload(): unknown {
    const v = this.form.getRawValue();
    const base = {
      firstName: v.firstName, lastName: v.lastName, phoneNumber: v.phoneNumber || null, assignedTrainerId: v.assignedTrainerId,
      goal: v.goal || null, gender: v.gender || null, dateOfBirth: v.dateOfBirth || null, heightCm: v.heightCm || null, weightKg: v.weightKg || null,
    };
    return this.editing() ? { ...base, isActive: v.isActive } : { ...base, email: v.email, password: v.password };
  }

  toggleActive(row: MemberListItem): void {
    this.api.setMemberActive(row.id, !row.isActive).subscribe(() => {
      this.toast.successKey(row.isActive ? 'admin.members.disabled' : 'admin.members.enabled');
      this.load();
    });
  }
}

// ================================================================== Member details (admin)

@Component({
  selector: 'app-admin-member-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TrainerMemberDetailPage, SubscriptionManagerComponent],
  template: `
    <app-trainer-member-detail [id]="id()" />
    <div class="mt-10"><app-subscription-manager [memberId]="+id()" /></div>
  `,
})
export class AdminMemberDetailPage {
  readonly id = input.required<string>();
}
