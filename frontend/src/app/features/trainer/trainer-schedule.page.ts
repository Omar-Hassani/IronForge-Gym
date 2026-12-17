import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { BookingStatus, ClassRoster, ScheduleItem } from '../../core/models/domain.models';
import { TrainerApiService } from '../../core/services/dashboard-api.services';
import { ToastService } from '../../core/services/ui.services';
import { DashHeaderComponent, ModalComponent, StatusBadgeComponent } from '../../shared/components/dashboard.components';
import { IconComponent } from '../../shared/components/icon.component';
import { EmptyStateComponent, SpinnerComponent } from '../../shared/components/ui.components';
import { LocalDatePipe, TimePipe } from '../../shared/pipes/format.pipes';

function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

@Component({
  selector: 'app-trainer-schedule',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, IconComponent, DashHeaderComponent, ModalComponent, StatusBadgeComponent, SpinnerComponent, EmptyStateComponent, LocalDatePipe, TimePipe],
  template: `
    <app-dash-header [title]="'trainer.nav.schedule' | translate" [subtitle]="'trainer.schedule.subtitle' | translate">
      <div class="inline-flex rounded-lg border border-ink-700 bg-ink-900 p-1">
        @for (w of [-1, 0, 1]; track w) {
          <button type="button" class="rounded-md px-3 py-1.5 text-sm font-bold transition"
                  [class]="week() === w ? 'bg-brand-500 text-white' : 'text-ink-300 hover:text-white'" (click)="setWeek(w)">
            {{ ('trainer.schedule.week' + (w + 1)) | translate }}
          </button>
        }
      </div>
    </app-dash-header>

    @if (items() === null) {
      <app-spinner />
    } @else if (!items()!.length) {
      <app-empty-state icon="calendar" [title]="'trainer.overview.noClasses' | translate" />
    } @else {
      <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        @for (c of items(); track c.id + c.date) {
          <article class="card p-5" [class.opacity-70]="c.hasStarted && week() >= 0">
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="text-sm font-bold text-brand-400">{{ c.date | localDate: 'weekday' }}</p>
                <h3 class="mt-1 text-lg font-bold text-white">{{ c.title }}</h3>
                <p class="text-sm text-ink-400"><span dir="ltr">{{ c.startTime | time }} – {{ c.endTime | time }}</span>@if (c.location) { · {{ c.location }} }</p>
              </div>
              <span [class]="c.isFull ? 'badge-warning' : 'badge-muted'">{{ c.bookedCount }}/{{ c.capacity }}</span>
            </div>
            <div class="mt-4 h-2 overflow-hidden rounded-full bg-ink-800">
              <div class="h-full rounded-full bg-gradient-to-r from-brand-500 to-ember-500" [style.width.%]="(c.bookedCount / c.capacity) * 100"></div>
            </div>
            <button type="button" class="btn-outline btn-sm mt-4 w-full" (click)="openRoster(c)">
              <app-icon name="users" [size]="14" />{{ 'trainer.schedule.roster' | translate }}
            </button>
          </article>
        }
      </div>
    }

    <app-modal [(open)]="rosterOpen" [title]="roster() ? roster()!.class.title + ' · ' + (roster()!.date | localDate: 'weekday') : ('trainer.schedule.roster' | translate)" size="lg">
      @if (roster() === null) {
        <app-spinner [block]="false" />
      } @else {
        <p class="mb-4 text-sm text-ink-400">{{ 'trainer.schedule.booked' | translate: { count: roster()!.bookedCount, capacity: roster()!.class.capacity } }}</p>
        @for (b of roster()!.bookings; track b.id) {
          <div class="mb-2 flex flex-wrap items-center gap-3 rounded-lg bg-ink-850 p-3">
            <div class="min-w-0 flex-1">
              <p class="font-semibold text-white">{{ b.memberName }}</p>
              @if (b.memberPhone) { <p class="text-xs text-ink-400" dir="ltr">{{ b.memberPhone }}</p> }
            </div>
            <app-status-badge [status]="b.status" />
            @if (b.status !== 'Cancelled' && canMark()) {
              <div class="flex gap-1">
                <button type="button" class="btn-sm btn rounded-md bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/40" [disabled]="busy() === b.id" (click)="mark(b.id, 'Attended')">{{ 'trainer.schedule.attended' | translate }}</button>
                <button type="button" class="btn-sm btn rounded-md bg-ink-700 text-ink-300 hover:bg-ink-600" [disabled]="busy() === b.id" (click)="mark(b.id, 'NoShow')">{{ 'trainer.schedule.noShow' | translate }}</button>
              </div>
            }
          </div>
        } @empty {
          <p class="py-6 text-center text-ink-500">{{ 'trainer.schedule.noBookings' | translate }}</p>
        }
        @if (!canMark() && roster()!.bookings.length) {
          <p class="mt-4 text-xs text-ink-500">{{ 'trainer.schedule.attendanceLater' | translate }}</p>
        }
      }
    </app-modal>
  `,
})
export class TrainerSchedulePage {
  private readonly api = inject(TrainerApiService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly week = signal(0);
  protected readonly items = signal<ScheduleItem[] | null>(null);
  protected readonly rosterOpen = signal(false);
  protected readonly roster = signal<ClassRoster | null>(null);
  protected readonly busy = signal<number | null>(null);

  constructor() {
    this.load();
  }

  setWeek(w: number): void {
    this.week.set(w);
    this.load();
  }

  /** Attendance can be recorded on or after the class date. */
  canMark(): boolean {
    const r = this.roster();
    return !!r && r.date <= isoDate(new Date());
  }

  openRoster(c: ScheduleItem): void {
    this.roster.set(null);
    this.rosterOpen.set(true);
    this.api.getRoster(c.id, c.date).subscribe((r) => this.roster.set(r));
  }

  mark(bookingId: number, status: BookingStatus): void {
    this.busy.set(bookingId);
    this.api.setAttendance(bookingId, status).subscribe({
      next: (updated) => {
        this.busy.set(null);
        this.roster.update((r) => r && { ...r, bookings: r.bookings.map((b) => (b.id === bookingId ? updated : b)) });
        this.toast.successKey('trainer.schedule.attendanceSaved');
      },
      error: () => this.busy.set(null),
    });
  }

  private load(): void {
    this.items.set(null);
    const d = new Date();
    d.setDate(d.getDate() + this.week() * 7);
    this.api.getSchedule(isoDate(d)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe((i) => this.items.set(i));
  }
}
