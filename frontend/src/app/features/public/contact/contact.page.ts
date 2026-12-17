import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { SITE } from '../../../core/config/site.config';
import { LanguageService } from '../../../core/services/language.service';
import { PublicApiService } from '../../../core/services/public-api.service';
import { ToastService } from '../../../core/services/ui.services';
import { PHONE_PATTERN, applyServerErrors, validateForm } from '../../../core/utils/form.utils';
import { IconComponent } from '../../../shared/components/icon.component';
import { FieldErrorComponent, PageHeroComponent } from '../../../shared/components/ui.components';
import { getErrorMessage } from '../../../core/http/interceptors';

@Component({
  selector: 'app-contact-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, TranslatePipe, IconComponent, PageHeroComponent, FieldErrorComponent],
  template: `
    <app-page-hero [title]="'contact.title' | translate" [subtitle]="'contact.subtitle' | translate" [eyebrow]="'nav.contact' | translate"
                   image="https://images.unsplash.com/photo-1540497077202-7c8a3999166f?auto=format&fit=crop&w=1920&q=60" />

    <section class="container-page py-16">
      <div class="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <!-- Info -->
        <div class="space-y-4">
          @for (c of contacts(); track c.icon) {
            <a [href]="c.href" [attr.target]="c.external ? '_blank' : null" rel="noopener"
               class="card-hover flex items-center gap-4 p-5">
              <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-500/15 text-brand-400"><app-icon [name]="c.icon" /></span>
              <div class="min-w-0">
                <p class="text-xs font-semibold uppercase text-ink-400">{{ c.label | translate }}</p>
                <p class="truncate font-semibold text-white" [attr.dir]="c.ltr ? 'ltr' : null">{{ c.value }}</p>
              </div>
            </a>
          }
          <a [href]="whatsappUrl()" target="_blank" rel="noopener" class="btn w-full bg-[#25D366] py-3.5 text-white hover:bg-[#1fb857]">
            <app-icon name="whatsapp" [size]="22" />{{ 'contact.whatsapp' | translate }}
          </a>
        </div>

        <!-- Form -->
        <div class="card p-6 sm:p-8">
          <h2 class="text-2xl font-bold uppercase text-white">{{ 'contact.formTitle' | translate }}</h2>
          <p class="mt-1 text-sm text-ink-400">{{ 'contact.formSubtitle' | translate }}</p>

          @if (sent()) {
            <div class="mt-8 flex flex-col items-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-8 text-center">
              <app-icon name="check-circle" [size]="48" class="text-emerald-400" />
              <p class="mt-4 text-lg font-bold text-white">{{ 'contact.sentTitle' | translate }}</p>
              <p class="mt-1 text-ink-300">{{ 'contact.sentText' | translate }}</p>
              <button type="button" class="btn-outline mt-6" (click)="sent.set(false)">{{ 'contact.sendAnother' | translate }}</button>
            </div>
          } @else {
            <form [formGroup]="form" (ngSubmit)="submit()" class="mt-6 grid gap-5 sm:grid-cols-2" novalidate>
              <div>
                <label class="form-label" for="c-name">{{ 'contact.name' | translate }} *</label>
                <input id="c-name" class="form-control" formControlName="name" autocomplete="name" />
                <app-field-error [control]="form.controls.name" />
              </div>
              <div>
                <label class="form-label" for="c-email">{{ 'contact.email' | translate }} *</label>
                <input id="c-email" type="email" class="form-control" formControlName="email" autocomplete="email" dir="ltr" />
                <app-field-error [control]="form.controls.email" />
              </div>
              <div>
                <label class="form-label" for="c-phone">{{ 'contact.phone' | translate }}</label>
                <input id="c-phone" type="tel" class="form-control" formControlName="phone" autocomplete="tel" dir="ltr" />
                <app-field-error [control]="form.controls.phone" />
              </div>
              <div>
                <label class="form-label" for="c-subject">{{ 'contact.subject' | translate }}</label>
                <input id="c-subject" class="form-control" formControlName="subject" />
                <app-field-error [control]="form.controls.subject" />
              </div>
              <div class="sm:col-span-2">
                <label class="form-label" for="c-message">{{ 'contact.message' | translate }} *</label>
                <textarea id="c-message" rows="5" class="form-control resize-y" formControlName="message"></textarea>
                <app-field-error [control]="form.controls.message" />
              </div>
              @if (error()) { <p class="rounded-md bg-red-500/10 p-3 text-sm text-red-400 sm:col-span-2">{{ error() }}</p> }
              <div class="sm:col-span-2">
                <button type="submit" class="btn-primary w-full sm:w-auto" [disabled]="sending()">
                  @if (sending()) { <span class="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span> }
                  {{ 'contact.send' | translate }}
                </button>
              </div>
            </form>
          }
        </div>
      </div>

      <div class="mt-12 overflow-hidden rounded-2xl border border-ink-700">
        <iframe [src]="mapUrl" class="h-96 w-full grayscale invert-[0.9] hue-rotate-180" loading="lazy" referrerpolicy="no-referrer-when-downgrade"
                [title]="'contact.map' | translate" allowfullscreen></iframe>
      </div>
    </section>
  `,
})
export class ContactPage {
  private readonly api = inject(PublicApiService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  // Static, trusted map URL from site config.
  protected readonly mapUrl = inject(DomSanitizer).bypassSecurityTrustResourceUrl(SITE.mapEmbedUrl);

  protected readonly sending = signal(false);
  protected readonly sent = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(256)]],
    phone: ['', [Validators.pattern(PHONE_PATTERN)]],
    subject: ['', [Validators.maxLength(200)]],
    message: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(4000)]],
  });

  protected readonly contacts = computed(() => [
    { icon: 'map-pin', label: 'contact.address', value: this.language.pick(SITE.address), href: 'https://maps.google.com/?q=' + encodeURIComponent(SITE.address.en), external: true, ltr: false },
    { icon: 'phone', label: 'contact.phone', value: SITE.phone, href: 'tel:' + SITE.phone.replace(/\s/g, ''), external: false, ltr: true },
    { icon: 'mail', label: 'contact.email', value: SITE.email, href: 'mailto:' + SITE.email, external: false, ltr: true },
    { icon: 'clock', label: 'contact.hours', value: this.language.pick(SITE.hours), href: '#', external: false, ltr: false },
  ]);

  protected readonly whatsappUrl = computed(() => {
    this.language.lang(); // re-compute when the language changes
    return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(this.translate.instant('contact.whatsappText'))}`;
  });

  submit(): void {
    this.error.set(null);
    if (!validateForm(this.form)) return;
    this.sending.set(true);
    this.api.sendContactMessage(this.form.getRawValue()).subscribe({
      next: (r) => {
        this.sending.set(false);
        this.sent.set(true);
        this.form.reset();
        this.toast.success(r.message ?? this.translate.instant('contact.sentTitle'));
      },
      error: (err) => {
        this.sending.set(false);
        this.error.set(applyServerErrors(this.form, err) ?? getErrorMessage(err, this.translate));
      },
    });
  }
}
