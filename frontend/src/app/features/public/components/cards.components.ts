import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { MembershipPlan, Testimonial, Trainer, TrainingProgram } from '../../../core/models/domain.models';
import { AuthService } from '../../../core/services/auth.service';
import { IconComponent } from '../../../shared/components/icon.component';
import { ImgComponent } from '../../../shared/components/ui.components';
import { ImageUrlPipe, MoneyPipe } from '../../../shared/pipes/format.pipes';

// ================================================================== Trainer card

@Component({
  selector: 'app-trainer-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, ImgComponent, ImageUrlPipe],
  template: `
    <article class="card-hover group relative overflow-hidden">
      <a [routerLink]="['/trainers', trainer().id]" class="block">
        <div class="relative aspect-[3/4] overflow-hidden">
          <app-img [src]="trainer().photoUrl | imageUrl" [alt]="trainer().fullName"
                   imgClass="h-full w-full object-cover transition duration-700 group-hover:scale-110 grayscale-[20%] group-hover:grayscale-0" />
          <div class="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/20 to-transparent"></div>
          <span class="badge-brand absolute start-3 top-3 backdrop-blur">{{ trainer().yearsOfExperience }}+ {{ 'trainers.years' | translate }}</span>
        </div>
        <div class="absolute inset-x-0 bottom-0 p-5">
          <h3 class="text-2xl font-bold uppercase text-white">{{ trainer().fullName }}</h3>
          <p class="mt-1 text-sm font-semibold text-brand-400">{{ trainer().specialty }}</p>
        </div>
      </a>
      <div class="absolute end-3 top-3 flex flex-col gap-2 opacity-0 transition group-hover:opacity-100">
        @if (trainer().instagramUrl) {
          <a [href]="trainer().instagramUrl" target="_blank" rel="noopener" aria-label="Instagram" class="flex h-9 w-9 items-center justify-center rounded-full bg-ink-950/80 text-white hover:bg-brand-500"><app-icon name="instagram" [size]="16" /></a>
        }
        @if (trainer().facebookUrl) {
          <a [href]="trainer().facebookUrl" target="_blank" rel="noopener" aria-label="Facebook" class="flex h-9 w-9 items-center justify-center rounded-full bg-ink-950/80 text-white hover:bg-brand-500"><app-icon name="facebook" [size]="16" /></a>
        }
        @if (trainer().youtubeUrl) {
          <a [href]="trainer().youtubeUrl" target="_blank" rel="noopener" aria-label="YouTube" class="flex h-9 w-9 items-center justify-center rounded-full bg-ink-950/80 text-white hover:bg-brand-500"><app-icon name="youtube" [size]="16" /></a>
        }
      </div>
    </article>
  `,
})
export class TrainerCardComponent {
  readonly trainer = input.required<Trainer>();
}

// ================================================================== Program card

@Component({
  selector: 'app-program-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, ImgComponent, ImageUrlPipe],
  template: `
    <article class="card-hover group flex h-full flex-col overflow-hidden">
      <a [routerLink]="['/programs', program().id]" class="relative block aspect-video overflow-hidden">
        <app-img [src]="program().imageUrl | imageUrl" [alt]="program().name" imgClass="h-full w-full object-cover transition duration-700 group-hover:scale-110" />
        <div class="absolute inset-0 bg-gradient-to-t from-ink-900 to-transparent"></div>
        <span class="badge absolute start-3 top-3 bg-brand-500 text-white">{{ 'enums.goal.' + program().goal | translate }}</span>
      </a>
      <div class="flex flex-1 flex-col p-5">
        <div class="mb-2 flex items-center gap-2 text-xs font-semibold uppercase text-ink-400">
          <span class="badge-muted">{{ 'enums.level.' + program().level | translate }}</span>
        </div>
        <h3 class="text-xl font-bold uppercase text-white">
          <a [routerLink]="['/programs', program().id]" class="hover:text-brand-400">{{ program().name }}</a>
        </h3>
        <p class="mt-2 line-clamp-3 flex-1 text-sm leading-6 text-ink-400">{{ program().description }}</p>
        <div class="mt-4 flex items-center gap-4 border-t border-ink-800 pt-4 text-sm text-ink-300">
          <span class="flex items-center gap-1.5"><app-icon name="calendar" [size]="16" class="text-brand-500" />{{ program().durationWeeks }} {{ 'programs.weeks' | translate }}</span>
          <span class="flex items-center gap-1.5"><app-icon name="flame" [size]="16" class="text-brand-500" />{{ program().sessionsPerWeek }}× / {{ 'programs.week' | translate }}</span>
        </div>
      </div>
    </article>
  `,
})
export class ProgramCardComponent {
  readonly program = input.required<TrainingProgram>();
}

// ================================================================== Plan card

@Component({
  selector: 'app-plan-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, IconComponent, MoneyPipe],
  template: `
    <article class="relative flex h-full flex-col rounded-2xl border p-7 transition duration-300 hover:-translate-y-1"
             [class]="plan().isPopular
               ? 'border-brand-500 bg-gradient-to-b from-brand-500/15 to-ink-900 shadow-2xl shadow-brand-500/20 lg:scale-105'
               : 'border-ink-700 bg-ink-900 hover:border-ink-500'">
      @if (plan().isPopular) {
        <span class="absolute -top-3.5 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 rounded-full bg-gradient-to-r from-brand-500 to-ember-500 px-4 py-1 text-xs font-bold uppercase text-white shadow-lg">
          {{ 'plans.popular' | translate }}
        </span>
      }
      <h3 class="text-2xl font-bold uppercase text-white">{{ plan().name }}</h3>
      @if (plan().description) { <p class="mt-2 text-sm text-ink-400">{{ plan().description }}</p> }

      <div class="my-6">
        <div class="flex items-end gap-1">
          <span class="font-display text-5xl font-bold text-white">{{ plan().price | money: 0 }}</span>
        </div>
        <p class="mt-1 text-sm text-ink-400">
          {{ 'plans.forMonths' | translate: { count: plan().durationInMonths } }}
          @if (plan().durationInMonths > 1) { · {{ plan().monthlyPrice | money }} / {{ 'plans.month' | translate }} }
        </p>
      </div>

      <ul class="mb-8 flex-1 space-y-3">
        @for (f of plan().features; track f) {
          <li class="flex items-start gap-3 text-sm text-ink-100">
            <span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-500/20 text-brand-400"><app-icon name="check" [size]="13" [stroke]="3" /></span>
            {{ f }}
          </li>
        }
      </ul>

      <button type="button" (click)="choose()" [class]="plan().isPopular ? 'btn-primary w-full' : 'btn-outline w-full'">
        {{ 'plans.choose' | translate }}
      </button>
    </article>
  `,
})
export class PlanCardComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly plan = input.required<MembershipPlan>();

  /** Members go to their subscription page; visitors register first; staff see contact. */
  choose(): void {
    const plan = this.plan().id;
    if (!this.auth.isAuthenticated()) {
      this.router.navigate(['/auth/register'], { queryParams: { plan } });
    } else if (this.auth.isMember()) {
      this.router.navigate(['/member/subscription'], { queryParams: { plan } });
    } else {
      this.router.navigate(['/contact']);
    }
  }
}

// ================================================================== Testimonial card

@Component({
  selector: 'app-testimonial-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, ImageUrlPipe],
  template: `
    <figure class="card relative flex h-full flex-col p-7">
      <app-icon name="quote" [size]="40" class="absolute end-6 top-6 text-brand-500/20" />
      <div class="mb-4 flex gap-0.5 text-amber-400">
        @for (s of stars; track $index) {
          <app-icon name="star" [size]="16" [class]="$index < testimonial().rating ? 'fill-current' : 'text-ink-600'" />
        }
      </div>
      <blockquote class="flex-1 leading-7 text-ink-100">“{{ testimonial().content }}”</blockquote>
      <figcaption class="mt-6 flex items-center gap-3 border-t border-ink-800 pt-5">
        @if (testimonial().imageUrl) {
          <img [src]="testimonial().imageUrl | imageUrl" [alt]="testimonial().name" class="h-11 w-11 rounded-full object-cover" loading="lazy" />
        } @else {
          <span class="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-ember-500 font-bold text-white">{{ testimonial().name.charAt(0) }}</span>
        }
        <div>
          <p class="font-bold text-white">{{ testimonial().name }}</p>
          @if (testimonial().role) { <p class="text-xs text-ink-400">{{ testimonial().role }}</p> }
        </div>
      </figcaption>
    </figure>
  `,
})
export class TestimonialCardComponent {
  readonly testimonial = input.required<Testimonial>();
  protected readonly stars = [1, 2, 3, 4, 5];
}
