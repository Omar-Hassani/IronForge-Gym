import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MembershipPlan, MySubscriptionStatus, PAYMENT_METHODS, PaymentMethod, Subscription } from '../../core/models/domain.models';
import { MemberApiService } from '../../core/services/dashboard-api.services';
import { PublicApiService } from '../../core/services/public-api.service';
import { ToastService } from '../../core/services/ui.services';
import { DashHeaderComponent, StatusBadgeComponent } from '../../shared/components/dashboard.components';
import { IconComponent } from '../../shared/components/icon.component';
import { SpinnerComponent } from '../../shared/components/ui.components';
import { LocalDatePipe, MoneyPipe } from '../../shared/pipes/format.pipes';

@Component({
  selector: 'app-member-subscription',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslatePipe, IconComponent, DashHeaderComponent, StatusBadgeComponent, SpinnerComponent, LocalDatePipe, MoneyPipe],
  template: `
    <app-dash-header [title]="'member.nav.subscription' | translate" [subtitle]="'member.subscription.subtitle' | translate" />

    @if (status() === null) {
      <app-spinner />
    } @else {
      <!-- Current status -->
      <div class="mb-8 grid gap-4 lg:grid-cols-3">
        <div class="card p-6 lg:col-span-2">
          <p class="text-sm font-semibold text-ink-400">{{ 'member.subscription.current' | translate }}</p>
          @if (status()!.current; as c) {
            <div class="mt-2 flex flex-wrap items-center gap-3">
              <h2 class="text-3xl font-bold uppercase text-white">{{ c.planName }}</h2>
              <app-status-badge [status]="c.status" />
            </div>
            <div class="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div><p class="text-xs text-ink-500">{{ 'member.subscription.start' | translate }}</p><p class="font-semibold text-white">{{ c.startDate | localDate }}</p></div>
              <div><p class="text-xs text-ink-500">{{ 'member.subscription.end' | translate }}</p><p class="font-semibold text-white">{{ c.endDate | localDate }}</p></div>
              <div><p class="text-xs text-ink-500">{{ 'member.overview.daysLeft' | translate }}</p><p class="font-semibold" [class]="status()!.showRenewalAlert ? 'text-amber-400' : 'text-white'">{{ status()!.remainingDays }}</p></div>
              <div><p class="text-xs text-ink-500">{{ 'member.subscription.paid' | translate }}</p><p class="font-semibold text-white">{{ c.totalPaid | money }}</p></div>
            </div>
            <div class="mt-5 h-2 overflow-hidden rounded-full bg-ink-800">
              <div class="h-full rounded-full bg-gradient-to-r from-brand-500 to-ember-500" [style.width.%]="usedPercent()"></div>
            </div>
          } @else {
            <p class="mt-2 text-xl font-bold text-white">{{ 'member.overview.noPlan' | translate }}</p>
            <p class="mt-1 text-sm text-ink-400">{{ 'member.alerts.noMembershipText' | translate }}</p>
          }
        </div>
        <div class="card space-y-4 p-6">
          @if (status()!.upcoming; as u) {
            <div>
              <p class="text-sm font-semibold text-ink-400">{{ 'member.subscription.upcoming' | translate }}</p>
              <p class="mt-1 font-bold text-white">{{ u.planName }}</p>
              <p class="text-sm text-ink-400">{{ u.startDate | localDate }} → {{ u.endDate | localDate }}</p>
            </div>
          }
          @if (status()!.pending; as p) {
            <div class="rounded-lg border border-sky-500/30 bg-sky-500/10 p-4">
              <p class="flex items-center gap-2 font-semibold text-sky-300"><app-icon name="clock" [size]="16" />{{ 'member.subscription.pendingTitle' | translate }}</p>
              <p class="mt-1 text-sm text-ink-300">{{ 'member.alerts.pending' | translate: { plan: p.planName } }}</p>
            </div>
          }
          @if (!status()!.upcoming && !status()!.pending) {
            <p class="text-sm text-ink-400">{{ 'member.subscription.renewHint' | translate }}</p>
          }
        </div>
      </div>

      <!-- Choose plan -->
      <section id="choose" class="card mb-8 p-6">
        <h2 class="text-xl font-bold text-white">{{ (status()!.current ? 'member.subscription.renewTitle' : 'member.subscription.chooseTitle') | translate }}</h2>
        <p class="mt-1 text-sm text-ink-400">{{ 'member.subscription.chooseText' | translate }}</p>

        @if (status()!.pending) {
          <p class="mt-4 rounded-md bg-ink-850 p-4 text-sm text-ink-300">{{ 'member.subscription.pendingBlock' | translate }}</p>
        } @else {
          <div class="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            @for (p of plans(); track p.id) {
              <label class="relative cursor-pointer rounded-xl border-2 p-5 transition"
                     [class]="selectedPlan() === p.id ? 'border-brand-500 bg-brand-500/10' : 'border-ink-700 hover:border-ink-500'">
                <input type="radio" name="plan" class="sr-only" [value]="p.id" [checked]="selectedPlan() === p.id" (change)="selectedPlan.set(p.id)" />
                @if (p.isPopular) { <span class="badge-brand absolute end-3 top-3">{{ 'plans.popular' | translate }}</span> }
                <p class="text-lg font-bold uppercase text-white">{{ p.name }}</p>
                <p class="mt-2 font-display text-3xl font-bold text-white">{{ p.price | money: 0 }}</p>
                <p class="text-xs text-ink-400">{{ 'plans.forMonths' | translate: { count: p.durationInMonths } }}</p>
              </label>
            }
          </div>
          <div class="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end">
            <div class="sm:w-64">
              <label class="form-label" for="pm">{{ 'member.subscription.paymentMethod' | translate }}</label>
              <select id="pm" class="form-control" [(ngModel)]="paymentMethod">
                @for (m of methods; track m) { <option [value]="m">{{ 'enums.payment.' + m | translate }}</option> }
              </select>
            </div>
            <button type="button" class="btn-primary" [disabled]="!selectedPlan() || submitting()" (click)="request()">
              {{ 'member.subscription.submit' | translate }}
              @if (selectedPlanObj(); as sp) { — {{ sp.price | money }} }
            </button>
          </div>
          <p class="mt-3 text-xs text-ink-500">{{ 'member.subscription.paymentNote' | translate }}</p>
        }
      </section>

      <!-- History -->
      <section class="card overflow-hidden">
        <h2 class="border-b border-ink-700 px-6 py-4 text-xl font-bold text-white">{{ 'member.subscription.history' | translate }}</h2>
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-ink-850 text-start text-xs uppercase text-ink-400">
              <tr>
                <th class="px-6 py-3 text-start">{{ 'member.subscription.plan' | translate }}</th>
                <th class="px-6 py-3 text-start">{{ 'member.subscription.start' | translate }}</th>
                <th class="px-6 py-3 text-start">{{ 'member.subscription.end' | translate }}</th>
                <th class="px-6 py-3 text-start">{{ 'member.subscription.paid' | translate }}</th>
                <th class="px-6 py-3 text-start">{{ 'common.status' | translate }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-800">
              @for (h of history(); track h.id) {
                <tr class="hover:bg-ink-850/50">
                  <td class="px-6 py-3 font-semibold text-white">{{ h.planName }}</td>
                  <td class="px-6 py-3 text-ink-300">{{ h.startDate | localDate }}</td>
                  <td class="px-6 py-3 text-ink-300">{{ h.endDate | localDate }}</td>
                  <td class="px-6 py-3 text-ink-300">{{ h.totalPaid | money }}</td>
                  <td class="px-6 py-3"><app-status-badge [status]="h.status" /></td>
                </tr>
              } @empty {
                <tr><td colspan="5" class="px-6 py-8 text-center text-ink-500">{{ 'member.subscription.noHistory' | translate }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }
  `,
})
export class MemberSubscriptionPage implements OnInit {
  private readonly api = inject(MemberApiService);
  private readonly publicApi = inject(PublicApiService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  /** Pre-selected plan from the pricing page (?plan=2). */
  readonly plan = input<string>();
  protected readonly methods = PAYMENT_METHODS;
  protected readonly status = signal<MySubscriptionStatus | null>(null);
  protected readonly history = signal<Subscription[]>([]);
  protected readonly plans = signal<MembershipPlan[]>([]);
  protected readonly selectedPlan = signal<number | null>(null);
  protected readonly submitting = signal(false);
  protected paymentMethod: PaymentMethod = 'Cash';

  protected readonly selectedPlanObj = computed(() => this.plans().find((p) => p.id === this.selectedPlan()) ?? null);
  protected readonly usedPercent = computed(() => {
    const s = this.status();
    if (!s?.current || !s.totalDays) return 0;
    return Math.max(0, Math.min(100, 100 - (s.current.daysRemaining / s.totalDays) * 100));
  });

  ngOnInit(): void {
    if (this.plan()) this.selectedPlan.set(+this.plan()!);
    this.publicApi.getPlans().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((p) => {
      this.plans.set(p);
      if (this.plan()) setTimeout(() => document.getElementById('choose')?.scrollIntoView({ behavior: 'smooth' }), 100);
    });
    this.load();
  }

  request(): void {
    const planId = this.selectedPlan();
    if (!planId) return;
    this.submitting.set(true);
    this.api.requestSubscription(planId, this.paymentMethod).subscribe({
      next: (r) => {
        this.submitting.set(false);
        this.toast.success(r.message ?? this.translate.instant('member.subscription.requested'));
        this.load();
      },
      error: () => this.submitting.set(false),
    });
  }

  private load(): void {
    this.api.getSubscriptionStatus().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((s) => this.status.set(s));
    this.api.getSubscriptionHistory().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((h) => this.history.set(h));
  }
}
