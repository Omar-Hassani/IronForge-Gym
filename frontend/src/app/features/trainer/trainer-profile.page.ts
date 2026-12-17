import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { getErrorMessage } from '../../core/http/interceptors';
import { TrainerAdmin } from '../../core/models/domain.models';
import { TrainerApiService } from '../../core/services/dashboard-api.services';
import { ToastService } from '../../core/services/ui.services';
import { PHONE_PATTERN, applyServerErrors, validateForm } from '../../core/utils/form.utils';
import { ChangePasswordComponent } from '../../shared/components/change-password.component';
import { DashHeaderComponent, ImageUploadComponent } from '../../shared/components/dashboard.components';
import { IconComponent } from '../../shared/components/icon.component';
import { FieldErrorComponent, SpinnerComponent } from '../../shared/components/ui.components';

const URL_PATTERN = /^https?:\/\/.+/i;

@Component({
  selector: 'app-trainer-profile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, IconComponent, DashHeaderComponent, ImageUploadComponent, FieldErrorComponent, SpinnerComponent, ChangePasswordComponent],
  template: `
    <app-dash-header [title]="'trainer.nav.profile' | translate" [subtitle]="'trainer.profile.subtitle' | translate">
      @if (profile()) {
        <a [routerLink]="['/trainers', profile()!.id]" target="_blank" class="btn-outline btn-sm"><app-icon name="eye" [size]="14" />{{ 'trainer.profile.viewPublic' | translate }}</a>
      }
    </app-dash-header>

    @if (profile() === null) {
      <app-spinner />
    } @else {
      <div class="grid gap-6 lg:grid-cols-3">
        <form [formGroup]="form" (ngSubmit)="save()" class="card space-y-5 p-6 lg:col-span-2" novalidate>
          <div class="flex flex-wrap items-center gap-4">
            <app-image-upload folder="trainers" [(url)]="photoUrl" />
            <div>
              <p class="text-xl font-bold text-white">{{ profile()!.fullName }}</p>
              <p class="text-sm text-brand-400">{{ profile()!.specialty }} · {{ profile()!.yearsOfExperience }}+ {{ 'trainers.years' | translate }}</p>
            </div>
          </div>
          <div>
            <label class="form-label" for="tp-bio">{{ 'trainers.about' | translate }} *</label>
            <textarea id="tp-bio" rows="5" class="form-control" formControlName="bio"></textarea>
            <app-field-error [control]="form.controls.bio" />
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="form-label" for="tp-phone">{{ 'auth.phone' | translate }}</label>
              <input id="tp-phone" class="form-control" formControlName="phoneNumber" dir="ltr" />
              <app-field-error [control]="form.controls.phoneNumber" />
            </div>
            @for (s of socials; track s.key) {
              <div>
                <label class="form-label" [for]="'tp-' + s.key">{{ s.label }}</label>
                <input [id]="'tp-' + s.key" class="form-control" [formControlName]="s.key" placeholder="https://" dir="ltr" />
                <app-field-error [control]="form.get(s.key)" />
              </div>
            }
          </div>
          @if (error()) { <p class="rounded-md bg-red-500/10 p-3 text-sm text-red-400">{{ error() }}</p> }
          <div class="flex justify-end">
            <button type="submit" class="btn-primary" [disabled]="saving()">{{ 'common.saveChanges' | translate }}</button>
          </div>
        </form>
        <app-change-password />
      </div>
    }
  `,
})
export class TrainerProfilePage {
  private readonly api = inject(TrainerApiService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);

  protected readonly profile = signal<TrainerAdmin | null>(null);
  protected readonly photoUrl = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly socials = [
    { key: 'instagramUrl', label: 'Instagram' },
    { key: 'facebookUrl', label: 'Facebook' },
    { key: 'twitterUrl', label: 'X / Twitter' },
    { key: 'youtubeUrl', label: 'YouTube' },
  ] as const;

  protected readonly form = inject(FormBuilder).group({
    bio: ['', [Validators.required, Validators.maxLength(2000)]],
    phoneNumber: ['' as string | null, Validators.pattern(PHONE_PATTERN)],
    instagramUrl: ['' as string | null, Validators.pattern(URL_PATTERN)],
    facebookUrl: ['' as string | null, Validators.pattern(URL_PATTERN)],
    twitterUrl: ['' as string | null, Validators.pattern(URL_PATTERN)],
    youtubeUrl: ['' as string | null, Validators.pattern(URL_PATTERN)],
  });

  constructor() {
    this.api.getProfile().pipe(takeUntilDestroyed()).subscribe((p) => this.fill(p));
  }

  save(): void {
    this.error.set(null);
    if (!validateForm(this.form)) return;
    const v = this.form.getRawValue();
    const clean = (s: string | null) => (s?.trim() ? s.trim() : null);
    this.saving.set(true);
    this.api.updateProfile({
      bio: v.bio, phoneNumber: clean(v.phoneNumber), photoUrl: this.photoUrl(),
      instagramUrl: clean(v.instagramUrl), facebookUrl: clean(v.facebookUrl), twitterUrl: clean(v.twitterUrl), youtubeUrl: clean(v.youtubeUrl),
    }).subscribe({
      next: (p) => { this.saving.set(false); this.fill(p); this.toast.successKey('profile.saved'); },
      error: (err) => {
        this.saving.set(false);
        this.error.set(applyServerErrors(this.form, err) ?? getErrorMessage(err, this.translate));
      },
    });
  }

  private fill(p: TrainerAdmin): void {
    this.profile.set(p);
    this.photoUrl.set(p.photoUrl);
    this.form.reset({
      bio: p.bio, phoneNumber: p.phoneNumber, instagramUrl: p.instagramUrl, facebookUrl: p.facebookUrl,
      twitterUrl: p.twitterUrl, youtubeUrl: p.youtubeUrl,
    });
  }
}
