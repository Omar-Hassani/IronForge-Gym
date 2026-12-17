import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { getErrorMessage } from '../../core/http/interceptors';
import { PagedResult } from '../../core/models/api.models';
import { FITNESS_GOALS, MemberDetail, Payment } from '../../core/models/domain.models';
import { AuthService } from '../../core/services/auth.service';
import { MemberApiService } from '../../core/services/dashboard-api.services';
import { ToastService } from '../../core/services/ui.services';
import { PHONE_PATTERN, applyServerErrors, validateForm } from '../../core/utils/form.utils';
import { ChangePasswordComponent } from '../../shared/components/change-password.component';
import { DashHeaderComponent, ImageUploadComponent, StatusBadgeComponent } from '../../shared/components/dashboard.components';
import { EmptyStateComponent, FieldErrorComponent, PaginationComponent, SpinnerComponent } from '../../shared/components/ui.components';
import { LocalDatePipe, MoneyPipe } from '../../shared/pipes/format.pipes';

// ================================================================== Payments

@Component({
  selector: 'app-member-payments',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, DashHeaderComponent, StatusBadgeComponent, SpinnerComponent, EmptyStateComponent, PaginationComponent, LocalDatePipe, MoneyPipe],
  template: `
    <app-dash-header [title]="'member.nav.payments' | translate" [subtitle]="'member.payments.subtitle' | translate" />
    @if (result() === null) {
      <app-spinner />
    } @else if (!result()!.items.length) {
      <app-empty-state icon="credit-card" [title]="'member.payments.empty' | translate" />
    } @else {
      <div class="card overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full whitespace-nowrap text-sm">
            <thead class="bg-ink-850 text-xs uppercase text-ink-400">
              <tr>
                <th class="px-6 py-3 text-start">{{ 'payments.date' | translate }}</th>
                <th class="px-6 py-3 text-start">{{ 'member.subscription.plan' | translate }}</th>
                <th class="px-6 py-3 text-start">{{ 'payments.amount' | translate }}</th>
                <th class="px-6 py-3 text-start">{{ 'payments.method' | translate }}</th>
                <th class="px-6 py-3 text-start">{{ 'payments.reference' | translate }}</th>
                <th class="px-6 py-3 text-start">{{ 'common.status' | translate }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-800">
              @for (p of result()!.items; track p.id) {
                <tr class="hover:bg-ink-850/50">
                  <td class="px-6 py-3 text-ink-100">{{ p.paymentDate | localDate }}</td>
                  <td class="px-6 py-3 font-semibold text-white">{{ p.planName }}</td>
                  <td class="px-6 py-3 font-bold text-white">{{ p.amount | money }}</td>
                  <td class="px-6 py-3 text-ink-300">{{ 'enums.payment.' + p.method | translate }}</td>
                  <td class="px-6 py-3 font-mono text-xs text-ink-400" dir="ltr">{{ p.transactionReference ?? '—' }}</td>
                  <td class="px-6 py-3"><app-status-badge [status]="p.status" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
      <app-pagination [page]="page()" [totalPages]="result()!.totalPages" (pageChange)="page.set($event); load()" />
    }
  `,
})
export class MemberPaymentsPage {
  private readonly api = inject(MemberApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly page = signal(1);
  protected readonly result = signal<PagedResult<Payment> | null>(null);

  constructor() {
    this.load();
  }

  load(): void {
    this.api.getPayments({ pageNumber: this.page(), pageSize: 15 }).pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((r) => this.result.set(r));
  }
}

// ================================================================== Profile

@Component({
  selector: 'app-member-profile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, TranslatePipe, DashHeaderComponent, ImageUploadComponent, FieldErrorComponent, SpinnerComponent, ChangePasswordComponent, LocalDatePipe],
  template: `
    <app-dash-header [title]="'member.nav.profile' | translate" [subtitle]="'profile.subtitle' | translate" />

    @if (profile() === null) {
      <app-spinner />
    } @else {
      <div class="grid gap-6 lg:grid-cols-3">
        <form [formGroup]="form" (ngSubmit)="save()" class="card space-y-6 p-6 lg:col-span-2" novalidate>
          <app-image-upload folder="profiles" shape="circle" [(url)]="imageUrl" />

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="form-label" for="pf-first">{{ 'auth.firstName' | translate }} *</label>
              <input id="pf-first" class="form-control" formControlName="firstName" />
              <app-field-error [control]="form.controls.firstName" />
            </div>
            <div>
              <label class="form-label" for="pf-last">{{ 'auth.lastName' | translate }} *</label>
              <input id="pf-last" class="form-control" formControlName="lastName" />
              <app-field-error [control]="form.controls.lastName" />
            </div>
            <div>
              <label class="form-label" for="pf-email">{{ 'auth.email' | translate }}</label>
              <input id="pf-email" class="form-control opacity-60" [value]="profile()!.email" disabled dir="ltr" />
            </div>
            <div>
              <label class="form-label" for="pf-phone">{{ 'auth.phone' | translate }}</label>
              <input id="pf-phone" type="tel" class="form-control" formControlName="phoneNumber" dir="ltr" />
              <app-field-error [control]="form.controls.phoneNumber" />
            </div>
          </div>

          <div>
            <h3 class="mb-4 font-bold text-white">{{ 'profile.bodyInfo' | translate }}</h3>
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label class="form-label" for="pf-height">{{ 'profile.height' | translate }} (cm)</label>
                <input id="pf-height" type="number" class="form-control" formControlName="heightCm" />
                <app-field-error [control]="form.controls.heightCm" />
              </div>
              <div>
                <label class="form-label" for="pf-weight">{{ 'progress.weight' | translate }} (kg)</label>
                <input id="pf-weight" type="number" step="0.1" class="form-control" formControlName="weightKg" />
                <app-field-error [control]="form.controls.weightKg" />
              </div>
              <div>
                <label class="form-label" for="pf-dob">{{ 'profile.dateOfBirth' | translate }}</label>
                <input id="pf-dob" type="date" class="form-control" formControlName="dateOfBirth" />
                <app-field-error [control]="form.controls.dateOfBirth" />
              </div>
              <div>
                <label class="form-label" for="pf-gender">{{ 'profile.gender' | translate }}</label>
                <select id="pf-gender" class="form-control" formControlName="gender">
                  <option [ngValue]="null">—</option>
                  <option value="Male">{{ 'enums.gender.Male' | translate }}</option>
                  <option value="Female">{{ 'enums.gender.Female' | translate }}</option>
                </select>
              </div>
              <div class="sm:col-span-2">
                <label class="form-label" for="pf-goal">{{ 'profile.goal' | translate }}</label>
                <select id="pf-goal" class="form-control" formControlName="goal">
                  <option [ngValue]="null">—</option>
                  @for (g of goals; track g) { <option [value]="g">{{ 'enums.fitnessGoal.' + g | translate }}</option> }
                </select>
              </div>
            </div>
          </div>

          @if (error()) { <p class="rounded-md bg-red-500/10 p-3 text-sm text-red-400">{{ error() }}</p> }
          <div class="flex justify-end">
            <button type="submit" class="btn-primary" [disabled]="saving()">{{ 'common.saveChanges' | translate }}</button>
          </div>
        </form>

        <div class="space-y-6">
          <section class="card p-6">
            <h2 class="text-xl font-bold text-white">{{ 'profile.summary' | translate }}</h2>
            <dl class="mt-4 space-y-3 text-sm">
              <div class="flex justify-between gap-4"><dt class="text-ink-400">{{ 'profile.memberSince' | translate }}</dt><dd class="text-white">{{ profile()!.joinedAt | localDate }}</dd></div>
              <div class="flex justify-between gap-4"><dt class="text-ink-400">{{ 'profile.trainer' | translate }}</dt><dd class="text-white">{{ profile()!.assignedTrainerName ?? '—' }}</dd></div>
              <div class="flex justify-between gap-4"><dt class="text-ink-400">{{ 'profile.age' | translate }}</dt><dd class="text-white">{{ profile()!.age ?? '—' }}</dd></div>
              <div class="flex justify-between gap-4"><dt class="text-ink-400">BMI</dt><dd class="text-white">{{ profile()!.bmi ?? '—' }}</dd></div>
            </dl>
          </section>
          <app-change-password />
        </div>
      </div>
    }
  `,
})
export class MemberProfilePage {
  private readonly api = inject(MemberApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);

  protected readonly goals = FITNESS_GOALS;
  protected readonly profile = signal<MemberDetail | null>(null);
  protected readonly imageUrl = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).group({
    firstName: ['', [Validators.required, Validators.maxLength(50)]],
    lastName: ['', [Validators.required, Validators.maxLength(50)]],
    phoneNumber: ['' as string | null, Validators.pattern(PHONE_PATTERN)],
    heightCm: [null as number | null, [Validators.min(80), Validators.max(260)]],
    weightKg: [null as number | null, [Validators.min(20), Validators.max(400)]],
    dateOfBirth: [null as string | null],
    gender: [null as string | null],
    goal: [null as string | null],
  });

  constructor() {
    this.api.getProfile().pipe(takeUntilDestroyed()).subscribe((p) => this.fill(p));
  }

  save(): void {
    this.error.set(null);
    if (!validateForm(this.form)) return;
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.api.updateProfile({
      firstName: v.firstName!, lastName: v.lastName!, phoneNumber: v.phoneNumber || null, profileImageUrl: this.imageUrl(),
      heightCm: v.heightCm, weightKg: v.weightKg, dateOfBirth: v.dateOfBirth || null, gender: v.gender, goal: v.goal,
    }).subscribe({
      next: (p) => {
        this.saving.set(false);
        this.fill(p);
        this.auth.reloadUser().subscribe(); // refresh name / avatar in the top bar
        this.toast.successKey('profile.saved');
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(applyServerErrors(this.form, err) ?? getErrorMessage(err, this.translate));
      },
    });
  }

  private fill(p: MemberDetail): void {
    this.profile.set(p);
    this.imageUrl.set(p.profileImageUrl);
    this.form.reset({
      firstName: p.firstName, lastName: p.lastName, phoneNumber: p.phoneNumber, heightCm: p.heightCm, weightKg: p.weightKg,
      dateOfBirth: p.dateOfBirth, gender: p.gender, goal: p.goal,
    });
  }
}
