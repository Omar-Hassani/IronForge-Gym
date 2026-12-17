import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { getErrorMessage } from '../../core/http/interceptors';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/ui.services';
import { PHONE_PATTERN, applyServerErrors, matchFields, strongPassword, validateForm } from '../../core/utils/form.utils';
import { IconComponent } from '../../shared/components/icon.component';
import { FieldErrorComponent } from '../../shared/components/ui.components';
import { AuthShellComponent } from './auth-shell.component';

/** Only allow internal redirects (prevents open-redirects via ?returnUrl=https://evil). */
function safeReturnUrl(url: string | null | undefined): string | null {
  return url && url.startsWith('/') && !url.startsWith('//') ? url : null;
}

const SPINNER = `<span class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>`;

// ================================================================== Password input with show/hide

@Component({
  selector: 'app-password-toggle',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, TranslatePipe],
  template: `
    <button type="button" class="absolute end-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-white" (click)="toggle()"
            [attr.aria-label]="(visible() ? 'auth.hidePassword' : 'auth.showPassword') | translate">
      <app-icon [name]="visible() ? 'eye-off' : 'eye'" [size]="18" />
    </button>
  `,
})
export class PasswordToggleComponent {
  readonly target = input.required<HTMLInputElement>();
  protected readonly visible = signal(false);

  toggle(): void {
    this.visible.update((v) => !v);
    this.target().type = this.visible() ? 'text' : 'password';
  }
}

// ================================================================== Login

@Component({
  selector: 'app-login-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, AuthShellComponent, FieldErrorComponent, PasswordToggleComponent],
  template: `
    <app-auth-shell [title]="'auth.login.title' | translate" [subtitle]="'auth.login.subtitle' | translate">
      <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-5" novalidate>
        <div>
          <label class="form-label" for="l-email">{{ 'auth.email' | translate }}</label>
          <input id="l-email" type="email" class="form-control" formControlName="email" autocomplete="email" dir="ltr" />
          <app-field-error [control]="form.controls.email" />
        </div>
        <div>
          <div class="mb-1.5 flex items-center justify-between">
            <label class="form-label !mb-0" for="l-password">{{ 'auth.password' | translate }}</label>
            <a routerLink="/auth/forgot-password" class="text-sm text-brand-400 hover:underline">{{ 'auth.login.forgot' | translate }}</a>
          </div>
          <div class="relative">
            <input #pwd id="l-password" type="password" class="form-control pe-11" formControlName="password" autocomplete="current-password" dir="ltr" />
            <app-password-toggle [target]="pwd" />
          </div>
          <app-field-error [control]="form.controls.password" />
        </div>
        @if (error()) { <p class="rounded-md bg-red-500/10 p-3 text-sm text-red-400" role="alert">{{ error() }}</p> }
        <button type="submit" class="btn-primary w-full py-3" [disabled]="loading()">
          @if (loading()) { <span [innerHTML]="spinner"></span> }
          {{ 'auth.login.submit' | translate }}
        </button>
      </form>
      <p class="mt-8 text-center text-sm text-ink-400">
        {{ 'auth.login.noAccount' | translate }}
        <a routerLink="/auth/register" [queryParams]="returnUrl() ? { returnUrl: returnUrl() } : {}" class="font-bold text-brand-400 hover:underline">{{ 'auth.login.register' | translate }}</a>
      </p>
      <div class="mt-8 rounded-lg border border-ink-700 bg-ink-900/60 p-4 text-xs text-ink-400">
        <p class="mb-1 font-semibold text-ink-300">{{ 'auth.login.demo' | translate }}</p>
        <p dir="ltr">admin&#64;ironforge.gym / Admin&#64;12345</p>
        <p dir="ltr">marcus&#64;ironforge.gym / Trainer&#64;12345</p>
        <p dir="ltr">member&#64;ironforge.gym / Member&#64;12345</p>
      </div>
    </app-auth-shell>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);

  readonly returnUrl = input<string>();
  protected readonly spinner = SPINNER;
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  submit(): void {
    this.error.set(null);
    if (!validateForm(this.form)) return;
    this.loading.set(true);
    const { email, password } = this.form.getRawValue();
    this.auth.login(email, password).subscribe({
      next: (user) => {
        this.loading.set(false);
        this.toast.success(this.translate.instant('auth.login.welcome', { name: user.firstName }));
        this.router.navigateByUrl(safeReturnUrl(this.returnUrl()) ?? this.auth.homeUrl());
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(applyServerErrors(this.form, err) ?? getErrorMessage(err, this.translate));
      },
    });
  }
}

// ================================================================== Register

@Component({
  selector: 'app-register-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, AuthShellComponent, FieldErrorComponent, PasswordToggleComponent],
  template: `
    <app-auth-shell [title]="'auth.register.title' | translate" [subtitle]="'auth.register.subtitle' | translate"
                    image="https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=1200&q=70">
      <form [formGroup]="form" (ngSubmit)="submit()" class="grid gap-5 sm:grid-cols-2" novalidate>
        <div>
          <label class="form-label" for="r-first">{{ 'auth.firstName' | translate }}</label>
          <input id="r-first" class="form-control" formControlName="firstName" autocomplete="given-name" />
          <app-field-error [control]="form.controls.firstName" />
        </div>
        <div>
          <label class="form-label" for="r-last">{{ 'auth.lastName' | translate }}</label>
          <input id="r-last" class="form-control" formControlName="lastName" autocomplete="family-name" />
          <app-field-error [control]="form.controls.lastName" />
        </div>
        <div class="sm:col-span-2">
          <label class="form-label" for="r-email">{{ 'auth.email' | translate }}</label>
          <input id="r-email" type="email" class="form-control" formControlName="email" autocomplete="email" dir="ltr" />
          <app-field-error [control]="form.controls.email" />
        </div>
        <div class="sm:col-span-2">
          <label class="form-label" for="r-phone">{{ 'auth.phone' | translate }} <span class="text-ink-500">({{ 'common.optional' | translate }})</span></label>
          <input id="r-phone" type="tel" class="form-control" formControlName="phoneNumber" autocomplete="tel" dir="ltr" />
          <app-field-error [control]="form.controls.phoneNumber" />
        </div>
        <div>
          <label class="form-label" for="r-password">{{ 'auth.password' | translate }}</label>
          <div class="relative">
            <input #pwd id="r-password" type="password" class="form-control pe-11" formControlName="password" autocomplete="new-password" dir="ltr" />
            <app-password-toggle [target]="pwd" />
          </div>
          <app-field-error [control]="form.controls.password" />
        </div>
        <div>
          <label class="form-label" for="r-confirm">{{ 'auth.confirmPassword' | translate }}</label>
          <input id="r-confirm" type="password" class="form-control" formControlName="confirmPassword" autocomplete="new-password" dir="ltr" />
          <app-field-error [control]="form.controls.confirmPassword" />
        </div>
        <p class="text-xs text-ink-500 sm:col-span-2">{{ 'auth.passwordHint' | translate }}</p>
        @if (error()) { <p class="rounded-md bg-red-500/10 p-3 text-sm text-red-400 sm:col-span-2" role="alert">{{ error() }}</p> }
        <button type="submit" class="btn-primary w-full py-3 sm:col-span-2" [disabled]="loading()">
          @if (loading()) { <span [innerHTML]="spinner"></span> }
          {{ 'auth.register.submit' | translate }}
        </button>
      </form>
      <p class="mt-8 text-center text-sm text-ink-400">
        {{ 'auth.register.haveAccount' | translate }}
        <a routerLink="/auth/login" class="font-bold text-brand-400 hover:underline">{{ 'auth.register.login' | translate }}</a>
      </p>
    </app-auth-shell>
  `,
})
export class RegisterPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);

  /** Plan chosen on the pricing page (?plan=2) — continue to subscription after sign-up. */
  readonly plan = input<string>();
  readonly returnUrl = input<string>();
  protected readonly spinner = SPINNER;
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      firstName: ['', [Validators.required, Validators.maxLength(50)]],
      lastName: ['', [Validators.required, Validators.maxLength(50)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(256)]],
      phoneNumber: ['', [Validators.pattern(PHONE_PATTERN)]],
      password: ['', [Validators.required, strongPassword]],
      confirmPassword: ['', Validators.required],
    },
    { validators: matchFields('password', 'confirmPassword') },
  );

  submit(): void {
    this.error.set(null);
    if (!validateForm(this.form)) return;
    this.loading.set(true);
    const value = this.form.getRawValue();
    this.auth.register({ ...value, phoneNumber: value.phoneNumber || null }).subscribe({
      next: (user) => {
        this.loading.set(false);
        this.toast.success(this.translate.instant('auth.register.welcome', { name: user.firstName }));
        const plan = this.plan();
        if (plan) this.router.navigate(['/member/subscription'], { queryParams: { plan } });
        else this.router.navigateByUrl(safeReturnUrl(this.returnUrl()) ?? '/member');
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(applyServerErrors(this.form, err) ?? getErrorMessage(err, this.translate));
      },
    });
  }
}

// ================================================================== Forgot password

@Component({
  selector: 'app-forgot-password-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, IconComponent, AuthShellComponent, FieldErrorComponent],
  template: `
    <app-auth-shell [title]="'auth.forgot.title' | translate" [subtitle]="'auth.forgot.subtitle' | translate">
      @if (sentMessage()) {
        <div class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
          <app-icon name="mail" [size]="40" class="text-emerald-400" />
          <p class="mt-3 text-ink-100">{{ sentMessage() }}</p>
        </div>
      } @else {
        <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-5" novalidate>
          <div>
            <label class="form-label" for="f-email">{{ 'auth.email' | translate }}</label>
            <input id="f-email" type="email" class="form-control" formControlName="email" autocomplete="email" dir="ltr" />
            <app-field-error [control]="form.controls.email" />
          </div>
          @if (error()) { <p class="rounded-md bg-red-500/10 p-3 text-sm text-red-400" role="alert">{{ error() }}</p> }
          <button type="submit" class="btn-primary w-full py-3" [disabled]="loading()">
            @if (loading()) { <span [innerHTML]="spinner"></span> }
            {{ 'auth.forgot.submit' | translate }}
          </button>
        </form>
      }
      <p class="mt-8 text-center text-sm">
        <a routerLink="/auth/login" class="inline-flex items-center gap-1 font-bold text-brand-400 hover:underline">
          <app-icon name="arrow-left" [size]="16" [flip]="true" />{{ 'auth.backToLogin' | translate }}
        </a>
      </p>
    </app-auth-shell>
  `,
})
export class ForgotPasswordPage {
  private readonly auth = inject(AuthService);
  private readonly translate = inject(TranslateService);
  protected readonly spinner = SPINNER;
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly sentMessage = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({ email: ['', [Validators.required, Validators.email]] });

  submit(): void {
    this.error.set(null);
    if (!validateForm(this.form)) return;
    this.loading.set(true);
    this.auth.forgotPassword(this.form.controls.email.value).subscribe({
      next: () => {
        this.loading.set(false);
        this.sentMessage.set(this.translate.instant('auth.forgot.sent'));
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(applyServerErrors(this.form, err) ?? getErrorMessage(err, this.translate));
      },
    });
  }
}

// ================================================================== Reset password

@Component({
  selector: 'app-reset-password-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, AuthShellComponent, FieldErrorComponent, PasswordToggleComponent],
  template: `
    <app-auth-shell [title]="'auth.reset.title' | translate" [subtitle]="'auth.reset.subtitle' | translate">
      @if (!email() || !token()) {
        <p class="rounded-md bg-red-500/10 p-4 text-red-400">{{ 'auth.reset.invalidLink' | translate }}</p>
        <a routerLink="/auth/forgot-password" class="btn-primary mt-6 w-full">{{ 'auth.forgot.submit' | translate }}</a>
      } @else {
        <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-5" novalidate>
          <p class="text-sm text-ink-400">{{ 'auth.email' | translate }}: <span class="font-semibold text-white" dir="ltr">{{ email() }}</span></p>
          <div>
            <label class="form-label" for="rp-password">{{ 'auth.newPassword' | translate }}</label>
            <div class="relative">
              <input #pwd id="rp-password" type="password" class="form-control pe-11" formControlName="newPassword" autocomplete="new-password" dir="ltr" />
              <app-password-toggle [target]="pwd" />
            </div>
            <app-field-error [control]="form.controls.newPassword" />
          </div>
          <div>
            <label class="form-label" for="rp-confirm">{{ 'auth.confirmPassword' | translate }}</label>
            <input id="rp-confirm" type="password" class="form-control" formControlName="confirmPassword" autocomplete="new-password" dir="ltr" />
            <app-field-error [control]="form.controls.confirmPassword" />
          </div>
          <p class="text-xs text-ink-500">{{ 'auth.passwordHint' | translate }}</p>
          @if (error()) { <p class="rounded-md bg-red-500/10 p-3 text-sm text-red-400" role="alert">{{ error() }}</p> }
          <button type="submit" class="btn-primary w-full py-3" [disabled]="loading()">
            @if (loading()) { <span [innerHTML]="spinner"></span> }
            {{ 'auth.reset.submit' | translate }}
          </button>
        </form>
      }
    </app-auth-shell>
  `,
})
export class ResetPasswordPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);

  readonly email = input<string>();
  readonly token = input<string>();
  protected readonly spinner = SPINNER;
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      newPassword: ['', [Validators.required, strongPassword]],
      confirmPassword: ['', Validators.required],
    },
    { validators: matchFields('newPassword', 'confirmPassword') },
  );

  submit(): void {
    this.error.set(null);
    if (!validateForm(this.form)) return;
    this.loading.set(true);
    this.auth.resetPassword({ email: this.email()!, token: this.token()!, ...this.form.getRawValue() }).subscribe({
      next: (message) => {
        this.loading.set(false);
        this.toast.success(message || this.translate.instant('auth.reset.success'));
        this.router.navigateByUrl('/auth/login');
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(applyServerErrors(this.form, err) ?? getErrorMessage(err, this.translate));
      },
    });
  }
}
