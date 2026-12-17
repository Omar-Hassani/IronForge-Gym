import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { MembershipPlan } from '../../../core/models/domain.models';
import { PublicApiService } from '../../../core/services/public-api.service';
import { IconComponent } from '../../../shared/components/icon.component';
import { EmptyStateComponent, PageHeroComponent, SpinnerComponent } from '../../../shared/components/ui.components';
import { PlanCardComponent } from '../components/cards.components';

@Component({
  selector: 'app-plans-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, PageHeroComponent, SpinnerComponent, EmptyStateComponent, PlanCardComponent],
  template: `
    <app-page-hero [title]="'plans.title' | translate" [subtitle]="'plans.subtitle' | translate" [eyebrow]="'nav.plans' | translate"
                   image="https://images.unsplash.com/photo-1574680096145-d05b474e2155?auto=format&fit=crop&w=1920&q=60" />

    <section class="container-page py-20">
      @if (plans() === null) {
        <app-spinner />
      } @else if (!plans()!.length) {
        <app-empty-state icon="credit-card" [title]="'plans.empty' | translate" />
      } @else {
        <div class="grid items-stretch gap-8 md:grid-cols-2 lg:grid-cols-4">
          @for (p of plans(); track p.id) { <app-plan-card [plan]="p" /> }
        </div>
      }

      <div class="mt-20 grid gap-6 md:grid-cols-3">
        @for (b of benefits; track b.key) {
          <div class="card p-6 text-center">
            <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-500/15 text-brand-400"><app-icon [name]="b.icon" [size]="26" /></span>
            <h3 class="mt-4 text-lg font-bold text-white">{{ 'plans.benefits.' + b.key + '.title' | translate }}</h3>
            <p class="mt-2 text-sm text-ink-400">{{ 'plans.benefits.' + b.key + '.text' | translate }}</p>
          </div>
        }
      </div>

      <div class="mt-16 rounded-2xl border border-ink-700 bg-gradient-to-r from-ink-900 to-ink-850 p-8 text-center sm:p-12">
        <h2 class="text-3xl font-bold uppercase text-white">{{ 'plans.questions' | translate }}</h2>
        <p class="mx-auto mt-3 max-w-xl text-ink-300">{{ 'plans.questionsText' | translate }}</p>
        <a routerLink="/contact" class="btn-primary mt-6">{{ 'nav.contact' | translate }}</a>
      </div>
    </section>
  `,
})
export class PlansPage {
  protected readonly plans = signal<MembershipPlan[] | null>(null);
  protected readonly benefits = [
    { key: 'noContract', icon: 'check-circle' },
    { key: 'freeAssessment', icon: 'activity' },
    { key: 'support', icon: 'users' },
  ];

  constructor() {
    inject(PublicApiService).getPlans().pipe(takeUntilDestroyed())
      .subscribe({ next: (p) => this.plans.set(p), error: () => this.plans.set([]) });
  }
}
