import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { PagedResult } from '../../core/models/api.models';
import { ClassBooking } from '../../core/models/domain.models';
import { MemberApiService } from '../../core/services/dashboard-api.services';
import { PublicApiService } from '../../core/services/public-api.service';
import { ConfirmService, ToastService } from '../../core/services/ui.services';
import { DashHeaderComponent, StatusBadgeComponent } from '../../shared/components/dashboard.components';
import { IconComponent } from '../../shared/components/icon.component';
import { EmptyStateComponent, PaginationComponent, SpinnerComponent } from '../../shared/components/ui.components';
import { LocalDatePipe, TimePipe } from '../../shared/pipes/format.pipes';
import { ScheduleBoardComponent } from '../public/schedule/schedule-board.component';

type Tab = 'book' | 'upcoming' | 'past';

@Component({
  selector: 'app-member-classes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, IconComponent, DashHeaderComponent, StatusBadgeComponent, SpinnerComponent, EmptyStateComponent,
    PaginationComponent, ScheduleBoardComponent, LocalDatePipe, TimePipe],
  template: `
    <app-dash-header [title]="'member.nav.classes' | translate" [subtitle]="'member.classes.subtitle' | translate" />

    <div class="mb-6 inline-flex rounded-lg border border-ink-700 bg-ink-900 p-1">
      @for (t of tabs; track t) {
        <button type="button" class="rounded-md px-4 py-2 text-sm font-bold transition"
                [class]="tab() === t ? 'bg-brand-500 text-white' : 'text-ink-300 hover:text-white'" (click)="setTab(t)">
          {{ 'member.classes.tabs.' + t | translate }}
        </button>
      }
    </div>

    @if (tab() === 'book') {
      <app-schedule-board />
    } @else {
      @if (loading()) {
        <app-spinner />
      } @else if (!result()?.items?.length) {
        <app-empty-state icon="calendar" [title]="(tab() === 'upcoming' ? 'member.classes.noUpcoming' : 'member.classes.noPast') | translate">
          @if (tab() === 'upcoming') { <button type="button" class="btn-primary" (click)="setTab('book')">{{ 'member.overview.bookClass' | translate }}</button> }
        </app-empty-state>
      } @else {
        <div class="grid gap-4 md:grid-cols-2">
          @for (b of result()!.items; track b.id) {
            <article class="card flex items-center gap-4 p-4">
              <div class="w-20 shrink-0 rounded-lg bg-brand-500/15 p-2 text-center">
                <p class="text-xs font-bold text-brand-400">{{ b.classDate | localDate: 'weekday' }}</p>
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                  <p class="font-bold text-white">{{ b.classTitle }}</p>
                  <app-status-badge [status]="b.status" />
                </div>
                <p class="mt-1 text-sm text-ink-400">
                  <span dir="ltr">{{ b.startTime | time }}</span> · {{ b.durationMinutes }} {{ 'common.minutes' | translate }} · {{ b.trainerName }}
                </p>
                @if (b.location) { <p class="text-xs text-ink-500">{{ b.location }}</p> }
              </div>
              @if (b.canCancel) {
                <button type="button" class="btn-ghost btn-sm shrink-0 text-red-400" [disabled]="busy() === b.id" (click)="cancel(b)">
                  <app-icon name="x" [size]="14" />{{ 'common.cancel' | translate }}
                </button>
              }
            </article>
          }
        </div>
        <app-pagination [page]="page()" [totalPages]="result()!.totalPages" (pageChange)="page.set($event); load()" />
      }
    }
  `,
})
export class MemberClassesPage {
  private readonly api = inject(MemberApiService);
  private readonly publicApi = inject(PublicApiService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly tabs: Tab[] = ['book', 'upcoming', 'past'];
  protected readonly tab = signal<Tab>('book');
  protected readonly page = signal(1);
  protected readonly loading = signal(false);
  protected readonly busy = signal<number | null>(null);
  protected readonly result = signal<PagedResult<ClassBooking> | null>(null);

  setTab(t: Tab): void {
    this.tab.set(t);
    this.page.set(1);
    if (t !== 'book') this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getBookings({ upcoming: this.tab() === 'upcoming', pageNumber: this.page(), pageSize: 10 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (r) => { this.result.set(r); this.loading.set(false); }, error: () => this.loading.set(false) });
  }

  async cancel(b: ClassBooking): Promise<void> {
    const ok = await this.confirm.confirm({
      title: this.translate.instant('schedule.cancelTitle'),
      message: this.translate.instant('schedule.cancelMessage', { title: b.classTitle }),
      danger: true,
    });
    if (!ok) return;
    this.busy.set(b.id);
    this.publicApi.cancelBooking(b.id).subscribe({
      next: () => { this.busy.set(null); this.toast.successKey('schedule.cancelledSuccess'); this.load(); },
      error: () => this.busy.set(null),
    });
  }
}
