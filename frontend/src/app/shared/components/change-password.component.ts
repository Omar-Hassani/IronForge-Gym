import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { getErrorMessage } from '../../core/http/interceptors';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/ui.services';
import { applyServerErrors, matchFields, strongPassword, validateForm } from '../../core/utils/form.utils';
import { FieldErrorComponent } from './ui.components';

@Component({
  selector: 'app-change-password',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, TranslatePipe, FieldErrorComponent],
  template: `
    <section class="card p-6">
      <h2 class="text-xl font-bold text-white">{{ 'profile.changePassword' | translate }}</h2>
      <form [formGroup]="form" (ngSubmit)="submit()" class="mt-5 space-y-4" novalidate>
        <div>
          <label class="form-label" for="cp-current">{{ 'profile.currentPassword' | translate }}</label>
          <input id="cp-current" type="password" class="form-control" formControlName="currentPassword" autocomplete="current-password" dir="ltr" />
          <app-field-error [control]="form.controls.currentPassword" />
        </div>
        <div>
          <label class="form-label" for="cp-new">{{ 'auth.newPassword' | translate }}</label>
          <input id="cp-new" type="password" class="form-control" formControlName="newPassword" autocomplete="new-password" dir="ltr" />
          <app-field-error [control]="form.controls.newPassword" />
        </div>
        <div>
          <label class="form-label" for="cp-confirm">{{ 'auth.confirmPassword' | translate }}</label>
          <input id="cp-confirm" type="password" class="form-control" formControlName="confirmPassword" autocomplete="new-password" dir="ltr" />
          <app-field-error [control]="form.controls.confirmPassword" />
        </div>
        @if (error()) { <p class="rounded-md bg-red-500/10 p-3 text-sm text-red-400">{{ error() }}</p> }
        <button type="submit" class="btn-outline w-full" [disabled]="saving()">{{ 'profile.updatePassword' | translate }}</button>
      </form>
    </section>
  `,
})
export class ChangePasswordComponent {
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      currentPassword: ['', Validators.required],
      newPassword: ['', [Validators.required, strongPassword]],
      confirmPassword: ['', Validators.required],
    },
    { validators: matchFields('newPassword', 'confirmPassword') },
  );

  submit(): void {
    this.error.set(null);
    if (!validateForm(this.form)) return;
    this.saving.set(true);
    this.auth.changePassword(this.form.getRawValue()).subscribe({
      next: (msg) => {
        this.saving.set(false);
        this.form.reset();
        this.toast.success(msg || this.translate.instant('profile.passwordChanged'));
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(applyServerErrors(this.form, err) ?? getErrorMessage(err, this.translate));
      },
    });
  }
}
