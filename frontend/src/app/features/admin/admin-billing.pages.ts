import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable, Subject, debounceTime, switchMap } from 'rxjs';
import { getErrorMessage } from '../../core/http/interceptors';
import { Lookup, PagedResult, QueryParams } from '../../core/models/api.models';
import { MembershipPlan, PAYMENT_METHODS, Payment, Subscription } from '../../core/models/domain.models';
import { AdminApiService } from '../../core/services/admin-api.service';
import { PublicApiService } from '../../core/services/public-api.service';
import { ConfirmService, ToastService } from '../../core/services/ui.services';
import { applyServerErrors, validateForm } from '../../core/utils/form.utils';
import { DashHeaderComponent, ModalComponent, StatusBadgeComponent } from '../../shared/components/dashboard.components';
import { IconComponent } from '../../shared/components/icon.component';
import { FieldErrorComponent, PaginationComponent, SpinnerComponent } from '../../shared/components/ui.components';
import { LocalDatePipe, MoneyPipe } from '../../shared/pipes/format.pipes';

const today = () => new Date().toISOString().slice(0, 10);
type DialogMode = 'create' | 'renew' | 'payment' | null;

// ================================================================== Subscription manager

/**
 * Lists subscriptions with admin actions (activate / renew / cancel / record payment / create).
 * When `memberId` is set it is scoped to one member (used on the member detail page).
 */
@Component({
  selector: 'app-subscription-manager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FormsModule, RouterLink, TranslatePipe, IconComponent, ModalComponent, StatusBadgeComponent, FieldErrorComponent,
    PaginationComponent, SpinnerComponent, LocalDatePipe, MoneyPipe],
  template: `
    <div class="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      @if (!memberId()) {
        <div class="flex flex-wrap gap-2">
          <input type="search" class="form-control !w-64" [placeholder]="'admin.common.search' | translate" (input)="search$.next($any($event.target).value)" />
          <select class="form-control !w-44" [ngModel]="filters()['status'] ?? ''" (ngModelChange)="setFilter('status', $event)">
            <option value="">{{ 'admin.common.allStatuses' | translate }}</option>
            @for (s of statuses; track s) { <option [value]="s">{{ 'status.' + s | translate }}</option> }
          </select>
          <label class="flex items-center gap-2 rounded-md border border-ink-700 px-3 text-sm text-ink-300">
            <input type="checkbox" class="accent-brand-500" [ngModel]="!!filters()['expiringWithinDays']" (ngModelChange)="setFilter('expiringWithinDays', $event ? 7 : null)" />
            {{ 'admin.subscriptions.expiringOnly' | translate }}
          </label>
        </div>
      } @else {
        <h2 class="text-xl font-bold text-white">{{ 'admin.nav.subscriptions' | translate }}</h2>
      }
      <button type="button" class="btn-primary btn-sm" (click)="openCreate()"><app-icon name="plus" [size]="14" />{{ 'admin.subscriptions.new' | translate }}</button>
    </div>

    <div class="card overflow-hidden">
      @if (result() === null) {
        <app-spinner />
      } @else {
        <div class="overflow-x-auto" [class.opacity-60]="loading()">
          <table class="w-full whitespace-nowrap text-sm">
            <thead class="bg-ink-850 text-xs uppercase text-ink-400">
              <tr>
                @if (!memberId()) { <th class="px-4 py-3 text-start">{{ 'admin.fields.member' | translate }}</th> }
                <th class="px-4 py-3 text-start">{{ 'member.subscription.plan' | translate }}</th>
                <th class="px-4 py-3 text-start">{{ 'admin.subscriptions.period' | translate }}</th>
                <th class="px-4 py-3 text-start">{{ 'member.overview.daysLeft' | translate }}</th>
                <th class="px-4 py-3 text-start">{{ 'member.subscription.paid' | translate }}</th>
                <th class="px-4 py-3 text-start">{{ 'common.status' | translate }}</th>
                <th class="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-800">
              @for (s of result()!.items; track s.id) {
                <tr class="hover:bg-ink-850/60">
                  @if (!memberId()) {
                    <td class="px-4 py-3">
                      <a [routerLink]="['/admin/members', s.memberProfileId]" class="font-semibold text-white hover:text-brand-400">{{ s.memberName }}</a>
                      <p class="text-xs text-ink-500" dir="ltr">{{ s.memberEmail }}</p>
                    </td>
                  }
                  <td class="px-4 py-3 font-semibold text-white">{{ s.planName }}</td>
                  <td class="px-4 py-3 text-ink-300">{{ s.startDate | localDate }} → {{ s.endDate | localDate }}</td>
                  <td class="px-4 py-3"><span [class]="s.status === 'Active' && s.daysRemaining <= 7 ? 'badge-warning' : 'badge-muted'">{{ s.daysRemaining }}</span></td>
                  <td class="px-4 py-3 text-ink-300">{{ s.totalPaid | money }} <span class="text-xs text-ink-500">/ {{ s.planPrice | money }}</span></td>
                  <td class="px-4 py-3"><app-status-badge [status]="s.status" /></td>
                  <td class="px-4 py-2">
                    <div class="flex justify-end gap-1">
                      @if (s.status === 'Pending') {
                        <button type="button" class="btn-sm btn rounded-md bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/40" [disabled]="busy() === s.id" (click)="activate(s)">{{ 'admin.subscriptions.activate' | translate }}</button>
                      }
                      @if (s.status === 'Active' || s.status === 'Expired') {
                        <button type="button" class="btn-sm btn rounded-md bg-brand-500/15 text-brand-300 hover:bg-brand-500/30" (click)="openRenew(s)">{{ 'admin.subscriptions.renew' | translate }}</button>
                      }
                      <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-ink-800 hover:text-white" (click)="openPayment(s)" [title]="'admin.subscriptions.addPayment' | translate"><app-icon name="credit-card" [size]="16" /></button>
                      @if (s.status === 'Active' || s.status === 'Pending') {
                        <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-red-500/10 hover:text-red-400" (click)="cancel(s)" [title]="'admin.subscriptions.cancel' | translate"><app-icon name="x-circle" [size]="16" /></button>
                      }
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="7" class="px-4 py-10 text-center text-ink-500">{{ 'admin.common.empty' | translate }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
    @if (result(); as r) { <app-pagination [page]="page()" [totalPages]="r.totalPages" (pageChange)="page.set($event); load()" /> }

    <!-- Create / renew / payment dialog -->
    <app-modal [open]="mode() !== null" (closed)="mode.set(null)" [title]="dialogTitle() | translate">
      <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-4" novalidate>
        @if (mode() === 'create' && !memberId()) {
          <div>
            <label class="form-label" for="s-member">{{ 'admin.fields.member' | translate }} *</label>
            <input type="search" class="form-control mb-2" [placeholder]="'admin.subscriptions.searchMember' | translate" (input)="memberSearch$.next($any($event.target).value)" />
            <select id="s-member" class="form-control" formControlName="memberProfileId" size="5">
              @for (m of memberOptions(); track m.id) { <option [ngValue]="m.id">{{ m.name }}</option> }
            </select>
            <app-field-error [control]="form.controls.memberProfileId" />
          </div>
        }
        @if (mode() === 'payment') {
          <p class="rounded-md bg-ink-850 p-3 text-sm text-ink-300">{{ target()?.memberName }} · {{ target()?.planName }}</p>
        } @else {
          <div>
            <label class="form-label" for="s-plan">{{ 'member.subscription.plan' | translate }} *</label>
            <select id="s-plan" class="form-control" formControlName="membershipPlanId" (change)="syncAmount()">
              @for (p of plans(); track p.id) { <option [ngValue]="p.id">{{ p.name }} — {{ p.price | money }} ({{ 'plans.forMonths' | translate: { count: p.durationInMonths } }})</option> }
            </select>
            <app-field-error [control]="form.controls.membershipPlanId" />
          </div>
        }
        @if (mode() === 'create') {
          <div>
            <label class="form-label" for="s-start">{{ 'member.subscription.start' | translate }}</label>
            <input id="s-start" type="date" class="form-control" formControlName="startDate" />
            <p class="mt-1 text-xs text-ink-500">{{ 'admin.subscriptions.startHint' | translate }}</p>
          </div>
        }
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="form-label" for="s-method">{{ 'member.subscription.paymentMethod' | translate }}</label>
            <select id="s-method" class="form-control" formControlName="paymentMethod">
              @for (m of methods; track m) { <option [value]="m">{{ 'enums.payment.' + m | translate }}</option> }
            </select>
          </div>
          <div>
            <label class="form-label" for="s-amount">{{ 'payments.amount' | translate }}</label>
            <input id="s-amount" type="number" min="0" step="0.01" class="form-control" formControlName="amount" />
            <app-field-error [control]="form.controls.amount" />
          </div>
        </div>
        @if (mode() === 'create') {
          <label class="flex items-center gap-3 rounded-lg border border-ink-700 p-3 text-sm">
            <input type="checkbox" class="h-4 w-4 accent-brand-500" formControlName="activateNow" />
            <span><b class="text-white">{{ 'admin.subscriptions.activateNow' | translate }}</b><br /><span class="text-xs text-ink-400">{{ 'admin.subscriptions.activateNowHint' | translate }}</span></span>
          </label>
        }
        @if (mode() === 'payment') {
          <div>
            <label class="form-label" for="s-ref">{{ 'payments.reference' | translate }}</label>
            <input id="s-ref" class="form-control" formControlName="reference" dir="ltr" />
          </div>
        }
        <div>
          <label class="form-label" for="s-notes">{{ 'progress.notes' | translate }}</label>
          <input id="s-notes" class="form-control" formControlName="notes" />
        </div>
        @if (error()) { <p class="rounded-md bg-red-500/10 p-3 text-sm text-red-400">{{ error() }}</p> }
        <div class="flex justify-end gap-3">
          <button type="button" class="btn-ghost" (click)="mode.set(null)">{{ 'common.cancel' | translate }}</button>
          <button type="submit" class="btn-primary" [disabled]="saving()">{{ 'common.save' | translate }}</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class SubscriptionManagerComponent implements OnInit {
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);

  readonly memberId = input<number | null>(null);
  /** Initial filters from the URL (e.g. ?status=Pending). */
  readonly initialFilters = input<QueryParams>({});

  protected readonly statuses = ['Pending', 'Active', 'Expired', 'Cancelled'];
  protected readonly methods = PAYMENT_METHODS;
  protected readonly page = signal(1);
  protected readonly loading = signal(false);
  protected readonly busy = signal<number | null>(null);
  protected readonly result = signal<PagedResult<Subscription> | null>(null);
  protected readonly filters = signal<QueryParams>({});
  protected readonly plans = signal<MembershipPlan[]>([]);
  protected readonly memberOptions = signal<Lookup[]>([]);
  protected readonly mode = signal<DialogMode>(null);
  protected readonly target = signal<Subscription | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly search$ = new Subject<string>();
  protected readonly memberSearch$ = new Subject<string>();
  private term = '';

  protected readonly form = this.fb.group({
    memberProfileId: [null as number | null],
    membershipPlanId: [null as number | null],
    startDate: [today()],
    paymentMethod: ['Cash'],
    amount: [null as number | null, [Validators.min(0)]],
    activateNow: [true],
    reference: [''],
    notes: [''],
  });

  constructor() {
    inject(PublicApiService).getPlans().pipe(takeUntilDestroyed()).subscribe((p) => this.plans.set(p));
    this.search$.pipe(debounceTime(350), takeUntilDestroyed()).subscribe((t) => { this.term = t; this.page.set(1); this.load(); });
    this.memberSearch$.pipe(debounceTime(300), switchMap((t) => this.api.memberLookup(t)), takeUntilDestroyed())
      .subscribe((m) => this.memberOptions.set(m));
  }

  ngOnInit(): void {
    this.filters.set({ ...this.initialFilters() });
    this.load();
  }

  protected dialogTitle(): string {
    return { create: 'admin.subscriptions.new', renew: 'admin.subscriptions.renew', payment: 'admin.subscriptions.addPayment' }[this.mode() ?? 'create'];
  }

  setFilter(key: string, value: unknown): void {
    this.filters.update((f) => ({ ...f, [key]: value === '' ? null : (value as string) }));
    this.page.set(1);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getSubscriptions({ ...this.filters(), memberProfileId: this.memberId(), search: this.term, pageNumber: this.page(), pageSize: 10 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (r) => { this.result.set(r); this.loading.set(false); }, error: () => this.loading.set(false) });
  }

  openCreate(): void {
    this.prepare('create', null);
    this.memberSearch$.next('');
    this.form.patchValue({ memberProfileId: this.memberId(), membershipPlanId: this.plans()[0]?.id ?? null, startDate: null, activateNow: true });
    this.syncAmount();
  }

  openRenew(s: Subscription): void {
    this.prepare('renew', s);
    this.form.patchValue({ membershipPlanId: s.membershipPlanId });
    this.syncAmount();
  }

  openPayment(s: Subscription): void {
    this.prepare('payment', s);
    this.form.patchValue({ amount: Math.max(0, s.planPrice - s.totalPaid) || s.planPrice });
  }

  syncAmount(): void {
    const plan = this.plans().find((p) => p.id === this.form.controls.membershipPlanId.value);
    if (plan) this.form.controls.amount.setValue(plan.price);
  }

  submit(): void {
    this.error.set(null);
    const v = this.form.getRawValue();
    const mode = this.mode();
    if (mode === 'create' && !v.memberProfileId) { this.form.controls.memberProfileId.setErrors({ required: true }); this.form.controls.memberProfileId.markAsTouched(); return; }
    if (mode !== 'payment' && !v.membershipPlanId) { this.form.controls.membershipPlanId.setErrors({ required: true }); this.form.controls.membershipPlanId.markAsTouched(); return; }
    if (!validateForm(this.form)) return;

    const amount = v.amount === null || v.amount === undefined || (v.amount as unknown) === '' ? null : Number(v.amount);
    const request: Observable<unknown> =
      mode === 'create'
        ? this.api.createSubscription({
            memberProfileId: v.memberProfileId, membershipPlanId: v.membershipPlanId, startDate: v.startDate || null,
            paymentMethod: v.paymentMethod, amountPaid: amount, activateNow: v.activateNow, notes: v.notes || null,
          })
        : mode === 'renew'
          ? this.api.renewSubscription(this.target()!.id, { membershipPlanId: v.membershipPlanId, paymentMethod: v.paymentMethod, amountPaid: amount, notes: v.notes || null })
          : this.api.createPayment({ subscriptionId: this.target()!.id, amount, method: v.paymentMethod, status: 'Completed', transactionReference: v.reference || null, notes: v.notes || null });

    this.saving.set(true);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.mode.set(null);
        this.toast.successKey(`admin.subscriptions.${mode}Done`);
        this.load();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.error.set(applyServerErrors(this.form, err) ?? getErrorMessage(err, this.translate));
      },
    });
  }

  activate(s: Subscription): void {
    this.busy.set(s.id);
    this.api.activateSubscription(s.id).subscribe({
      next: () => { this.busy.set(null); this.toast.successKey('admin.subscriptions.activated'); this.load(); },
      error: () => this.busy.set(null),
    });
  }

  async cancel(s: Subscription): Promise<void> {
    const ok = await this.confirm.confirm({
      title: this.translate.instant('admin.subscriptions.cancelTitle'),
      message: this.translate.instant('admin.subscriptions.cancelText', { member: s.memberName, plan: s.planName }),
      confirmText: this.translate.instant('admin.subscriptions.cancel'),
      danger: true,
    });
    if (!ok) return;
    this.api.cancelSubscription(s.id, null).subscribe(() => { this.toast.successKey('admin.subscriptions.cancelled'); this.load(); });
  }

  private prepare(mode: DialogMode, target: Subscription | null): void {
    this.error.set(null);
    this.target.set(target);
    this.form.reset({ paymentMethod: 'Cash', activateNow: true, startDate: today(), reference: '', notes: '' });
    this.mode.set(mode);
  }
}

@Component({
  selector: 'app-admin-subscriptions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, DashHeaderComponent, SubscriptionManagerComponent],
  template: `
    <app-dash-header [title]="'admin.nav.subscriptions' | translate" [subtitle]="'admin.subscriptions.subtitle' | translate" />
    <app-subscription-manager [initialFilters]="initial" />
  `,
})
export class AdminSubscriptionsPage {
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;
  protected readonly initial: QueryParams = {
    status: this.query.get('status'),
    expiringWithinDays: this.query.get('expiring') ? 7 : null,
  };
}

// ================================================================== Payments

@Component({
  selector: 'app-admin-payments',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, TranslatePipe, DashHeaderComponent, PaginationComponent, SpinnerComponent, LocalDatePipe, MoneyPipe],
  template: `
    <app-dash-header [title]="'admin.nav.payments' | translate" [subtitle]="'admin.payments.subtitle' | translate" />

    <div class="mb-4 flex flex-wrap gap-2">
      <input type="search" class="form-control !w-60" [placeholder]="'admin.common.search' | translate" (input)="search$.next($any($event.target).value)" />
      <select class="form-control !w-40" [ngModel]="filters()['status'] ?? ''" (ngModelChange)="setFilter('status', $event)">
        <option value="">{{ 'admin.common.allStatuses' | translate }}</option>
        @for (s of statuses; track s) { <option [value]="s">{{ 'status.' + s | translate }}</option> }
      </select>
      <select class="form-control !w-40" [ngModel]="filters()['method'] ?? ''" (ngModelChange)="setFilter('method', $event)">
        <option value="">{{ 'admin.payments.allMethods' | translate }}</option>
        @for (m of methods; track m) { <option [value]="m">{{ 'enums.payment.' + m | translate }}</option> }
      </select>
      <label class="flex items-center gap-2 text-sm text-ink-400">{{ 'admin.payments.from' | translate }}
        <input type="date" class="form-control !w-40" (change)="setFilter('from', $any($event.target).value)" /></label>
      <label class="flex items-center gap-2 text-sm text-ink-400">{{ 'admin.payments.to' | translate }}
        <input type="date" class="form-control !w-40" (change)="setFilter('to', $any($event.target).value)" /></label>
    </div>

    <div class="card overflow-hidden">
      @if (result() === null) {
        <app-spinner />
      } @else {
        <div class="overflow-x-auto" [class.opacity-60]="loading()">
          <table class="w-full whitespace-nowrap text-sm">
            <thead class="bg-ink-850 text-xs uppercase text-ink-400">
              <tr>
                <th class="px-4 py-3 text-start">{{ 'payments.date' | translate }}</th>
                <th class="px-4 py-3 text-start">{{ 'admin.fields.member' | translate }}</th>
                <th class="px-4 py-3 text-start">{{ 'member.subscription.plan' | translate }}</th>
                <th class="px-4 py-3 text-start">{{ 'payments.amount' | translate }}</th>
                <th class="px-4 py-3 text-start">{{ 'payments.method' | translate }}</th>
                <th class="px-4 py-3 text-start">{{ 'payments.reference' | translate }}</th>
                <th class="px-4 py-3 text-start">{{ 'common.status' | translate }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-800">
              @for (p of result()!.items; track p.id) {
                <tr class="hover:bg-ink-850/60">
                  <td class="px-4 py-3 text-ink-300">{{ p.paymentDate | localDate }}</td>
                  <td class="px-4 py-3"><a [routerLink]="['/admin/members', p.memberProfileId]" class="font-semibold text-white hover:text-brand-400">{{ p.memberName }}</a></td>
                  <td class="px-4 py-3 text-ink-300">{{ p.planName }}</td>
                  <td class="px-4 py-3 font-bold text-white">{{ p.amount | money }}</td>
                  <td class="px-4 py-3 text-ink-300">{{ 'enums.payment.' + p.method | translate }}</td>
                  <td class="px-4 py-3 font-mono text-xs text-ink-500" dir="ltr">{{ p.transactionReference ?? '—' }}</td>
                  <td class="px-4 py-3">
                    <select class="rounded-md border border-ink-700 bg-ink-850 px-2 py-1 text-xs text-ink-100" [ngModel]="p.status" (ngModelChange)="setStatus(p, $event)">
                      @for (s of statuses; track s) { <option [value]="s">{{ 'status.' + s | translate }}</option> }
                    </select>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="7" class="px-4 py-10 text-center text-ink-500">{{ 'admin.common.empty' | translate }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
    @if (result(); as r) { <app-pagination [page]="page()" [totalPages]="r.totalPages" (pageChange)="page.set($event); load()" /> }
  `,
})
export class AdminPaymentsPage {
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly statuses = ['Pending', 'Completed', 'Failed', 'Refunded'];
  protected readonly methods = PAYMENT_METHODS;
  protected readonly page = signal(1);
  protected readonly loading = signal(false);
  protected readonly result = signal<PagedResult<Payment> | null>(null);
  protected readonly filters = signal<QueryParams>({ status: inject(ActivatedRoute).snapshot.queryParamMap.get('status') });
  protected readonly search$ = new Subject<string>();
  private term = '';

  constructor() {
    this.search$.pipe(debounceTime(350), takeUntilDestroyed()).subscribe((t) => { this.term = t; this.page.set(1); this.load(); });
    this.load();
  }

  setFilter(key: string, value: string): void {
    this.filters.update((f) => ({ ...f, [key]: value || null }));
    this.page.set(1);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getPayments({ ...this.filters(), search: this.term, pageNumber: this.page(), pageSize: 15 }).pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (r) => { this.result.set(r); this.loading.set(false); }, error: () => this.loading.set(false) });
  }

  setStatus(p: Payment, status: string): void {
    this.api.setPaymentStatus(p.id, status).subscribe(() => { this.toast.successKey('admin.payments.updated'); this.load(); });
  }
}
