import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ScheduleItem } from '../../../core/models/domain.models';
import { AuthService } from '../../../core/services/auth.service';
import { PublicApiService } from '../../../core/services/public-api.service';
import { ConfirmService, ToastService } from '../../../core/services/ui.services';
import { IconComponent } from '../../../shared/components/icon.component';
import { EmptyStateComponent, SpinnerComponent } from '../../../shared/components/ui.components';
import { LocalDatePipe, TimePipe } from '../../../shared/pipes/format.pipes';

interface DayColumn {
  date: string;
  items: ScheduleItem[];
}

/** yyyy-MM-dd for a local date. */
function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

@Component({
  selector: 'app-schedule-board',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, SpinnerComponent, EmptyStateComponent, LocalDatePipe, TimePipe],
  template: `
    <div>
      <!-- Week switcher -->
      <div class="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div class="inline-flex rounded-lg border border-ink-700 bg-ink-900 p-1">
          <button type="button" class="rounded-md px-4 py-2 text-sm font-bold transition" [class]="weekOffset() === 0 ? 'bg-brand-500 text-white' : 'text-ink-300 hover:text-white'"
                  (click)="setWeek(0)">{{ 'schedule.thisWeek' | translate }}</button>
          <button type="button" class="rounded-md px-4 py-2 text-sm font-bold transition" [class]="weekOffset() === 1 ? 'bg-brand-500 text-white' : 'text-ink-300 hover:text-white'"
                  (click)="setWeek(1)">{{ 'schedule.nextWeek' | translate }}</button>
        </div>
        @if (!auth.isAuthenticated()) {
          <p class="flex items-center gap-2 text-sm text-ink-400">
            <app-icon name="info" [size]="16" class="text-brand-500" />
            <a [routerLink]="['/auth/login']" [queryParams]="{ returnUrl: '/schedule' }" class="text-brand-400 hover:underline">{{ 'schedule.loginToBook' | translate }}</a>
          </p>
        }
      </div>

      @if (loading()) {
        <app-spinner />
      } @else if (!items().length) {
        <app-empty-state icon="calendar" [title]="'schedule.empty' | translate" />
      } @else {
        <!-- Day tabs (mobile / tablet) -->
        <div class="mb-6 flex gap-2 overflow-x-auto pb-2 lg:hidden">
          @for (d of days(); track d.date) {
            <button type="button" class="shrink-0 rounded-lg border px-4 py-2 text-center transition"
                    [class]="selectedDate() === d.date ? 'border-brand-500 bg-brand-500 text-white' : 'border-ink-700 bg-ink-900 text-ink-300'"
                    (click)="selectedDate.set(d.date)">
              <span class="block text-xs font-semibold">{{ d.date | localDate: 'weekday' }}</span>
              <span class="block text-xs opacity-75">{{ d.items.length }} {{ 'schedule.classes' | translate }}</span>
            </button>
          }
        </div>

        <div class="grid gap-4 lg:grid-cols-7">
          @for (d of days(); track d.date) {
            <div [class.hidden]="selectedDate() !== d.date" class="lg:!block">
              <div class="mb-3 hidden rounded-lg border-b-2 border-brand-500 bg-ink-900 px-3 py-2 text-center lg:block">
                <p class="text-sm font-bold text-white">{{ 'days.' + dayName(d.date) | translate }}</p>
                <p class="text-xs text-ink-400">{{ d.date | localDate: 'short' }}</p>
              </div>
              <div class="space-y-3">
                @for (c of d.items; track c.id) {
                  <article class="card p-4 transition hover:border-brand-500/50" [class.opacity-60]="c.hasStarted">
                    <p class="text-xs font-bold text-brand-400" dir="ltr">{{ c.startTime | time }} – {{ c.endTime | time }}</p>
                    <h3 class="mt-1 font-bold leading-tight text-white">{{ c.title }}</h3>
                    <p class="mt-1 flex items-center gap-1 text-xs text-ink-400"><app-icon name="user" [size]="12" />{{ c.trainerName }}</p>
                    @if (c.location) { <p class="flex items-center gap-1 text-xs text-ink-400"><app-icon name="map-pin" [size]="12" />{{ c.location }}</p> }
                    <div class="mt-3 flex items-center justify-between gap-2">
                      @if (c.isFull) {
                        <span class="badge-muted">{{ 'schedule.full' | translate }}</span>
                      } @else {
                        <span [class]="c.availableSpots <= 3 ? 'badge-warning' : 'badge-success'">{{ 'schedule.spotsLeft' | translate: { count: c.availableSpots } }}</span>
                      }
                    </div>
                    @if (auth.isMember() && !c.hasStarted) {
                      @if (c.isBookedByMe) {
                        <button type="button" class="btn-outline btn-sm mt-3 w-full" [disabled]="busyId() === c.id" (click)="cancel(c)">
                          <app-icon name="check" [size]="14" />{{ 'schedule.booked' | translate }} · {{ 'common.cancel' | translate }}
                        </button>
                      } @else {
                        <button type="button" class="btn-primary btn-sm mt-3 w-full" [disabled]="c.isFull || busyId() === c.id" (click)="book(c)">
                          {{ 'schedule.book' | translate }}
                        </button>
                      }
                    }
                  </article>
                } @empty {
                  <p class="rounded-lg border border-dashed border-ink-700 p-4 text-center text-xs text-ink-500">{{ 'schedule.noClassesDay' | translate }}</p>
                }
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class ScheduleBoardComponent {
  private readonly api = inject(PublicApiService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);

  protected readonly weekOffset = signal(0);
  protected readonly loading = signal(true);
  protected readonly items = signal<ScheduleItem[]>([]);
  protected readonly selectedDate = signal('');
  protected readonly busyId = signal<number | null>(null);

  private readonly startDate = computed(() => {
    const d = new Date();
    d.setDate(d.getDate() + this.weekOffset() * 7);
    return isoDate(d);
  });

  /** Seven columns starting at the selected week's first day. */
  protected readonly days = computed<DayColumn[]>(() => {
    const start = new Date(this.startDate() + 'T00:00:00');
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const date = isoDate(d);
      return { date, items: this.items().filter((c) => c.date === date) };
    });
  });

  constructor() {
    this.load();
  }

  setWeek(offset: number): void {
    this.weekOffset.set(offset);
    this.load();
  }

  dayName(date: string): string {
    return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(date + 'T00:00:00').getDay()];
  }

  book(c: ScheduleItem): void {
    this.busyId.set(c.id);
    this.api.bookClass(c.id, c.date).subscribe({
      next: (r) => {
        this.toast.success(r.message ?? this.translate.instant('schedule.bookedSuccess'));
        this.busyId.set(null);
        this.load(false);
      },
      error: () => this.busyId.set(null),
    });
  }

  async cancel(c: ScheduleItem): Promise<void> {
    if (!c.myBookingId) return;
    const ok = await this.confirm.confirm({
      title: this.translate.instant('schedule.cancelTitle'),
      message: this.translate.instant('schedule.cancelMessage', { title: c.title }),
      danger: true,
    });
    if (!ok) return;
    this.busyId.set(c.id);
    this.api.cancelBooking(c.myBookingId).subscribe({
      next: () => {
        this.toast.successKey('schedule.cancelledSuccess');
        this.busyId.set(null);
        this.load(false);
      },
      error: () => this.busyId.set(null),
    });
  }

  private load(showSpinner = true): void {
    if (showSpinner) this.loading.set(true);
    this.api.getSchedule(this.startDate()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (items) => {
        this.items.set(items);
        if (!this.days().some((d) => d.date === this.selectedDate())) this.selectedDate.set(this.days()[0].date);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
