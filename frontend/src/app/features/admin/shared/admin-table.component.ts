import { ChangeDetectionStrategy, Component, TemplateRef, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { StatusBadgeComponent } from '../../../shared/components/dashboard.components';
import { PaginationComponent, SpinnerComponent } from '../../../shared/components/ui.components';
import { ImageUrlPipe, LocalDatePipe, MoneyPipe } from '../../../shared/pipes/format.pipes';

export type ColumnType = 'text' | 'strong' | 'image' | 'status' | 'bool' | 'date' | 'money' | 'translate';

export interface Column<T> {
  /** Translation key for the header. */
  header: string;
  value: (row: T) => unknown;
  type?: ColumnType;
  /** Secondary muted line under the value. */
  sub?: (row: T) => string | null | undefined;
  /** For type 'translate': prefix prepended to the value (e.g. 'days.'). */
  prefix?: string;
  /** Hide on small screens. */
  hideSm?: boolean;
  ltr?: boolean;
}

/** Data table used by every admin list page. Row actions are projected through `actions`. */
@Component({
  selector: 'app-admin-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, TranslatePipe, StatusBadgeComponent, PaginationComponent, SpinnerComponent, ImageUrlPipe, LocalDatePipe, MoneyPipe],
  template: `
    <div class="card overflow-hidden">
      @if (loading() && !rows().length) {
        <app-spinner />
      } @else {
        <div class="overflow-x-auto" [class.opacity-60]="loading()">
          <table class="w-full whitespace-nowrap text-sm">
            <thead class="bg-ink-850 text-xs uppercase text-ink-400">
              <tr>
                @for (c of columns(); track c.header) {
                  <th class="px-4 py-3 text-start font-semibold" [class.hidden]="c.hideSm" [class.md:table-cell]="c.hideSm">{{ c.header | translate }}</th>
                }
                @if (actions()) { <th class="px-4 py-3"></th> }
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-800">
              @for (row of rows(); track trackBy(row)) {
                <tr class="transition hover:bg-ink-850/60">
                  @for (c of columns(); track c.header) {
                    <td class="px-4 py-3 align-middle" [class.hidden]="c.hideSm" [class.md:table-cell]="c.hideSm">
                      @let v = c.value(row);
                      @switch (c.type ?? 'text') {
                        @case ('image') {
                          @if (v) { <img [src]="$any(v) | imageUrl" alt="" class="h-10 w-10 rounded-md object-cover" loading="lazy" /> }
                          @else { <span class="flex h-10 w-10 items-center justify-center rounded-md bg-ink-800 text-ink-600">—</span> }
                        }
                        @case ('status') { <app-status-badge [status]="$any(v)" /> }
                        @case ('bool') { <span [class]="v ? 'badge-success' : 'badge-muted'">{{ (v ? 'common.yes' : 'common.no') | translate }}</span> }
                        @case ('date') { <span class="text-ink-300">{{ $any(v) | localDate }}</span> }
                        @case ('money') { <span class="font-semibold text-white">{{ $any(v) | money }}</span> }
                        @case ('translate') { <span class="text-ink-300">{{ v ? ((c.prefix ?? '') + v | translate) : '—' }}</span> }
                        @case ('strong') { <span class="font-semibold text-white" [attr.dir]="c.ltr ? 'ltr' : null">{{ v ?? '—' }}</span> }
                        @default { <span class="text-ink-300" [attr.dir]="c.ltr ? 'ltr' : null">{{ v ?? '—' }}</span> }
                      }
                      @if (c.sub && c.sub(row)) { <p class="mt-0.5 text-xs text-ink-500">{{ c.sub(row) }}</p> }
                    </td>
                  }
                  @if (actions()) {
                    <td class="px-4 py-2 text-end"><div class="flex justify-end gap-1"><ng-container *ngTemplateOutlet="actions()!; context: { $implicit: row }" /></div></td>
                  }
                </tr>
              } @empty {
                <tr><td [attr.colspan]="columns().length + 1" class="px-4 py-12 text-center text-ink-500">{{ 'admin.common.empty' | translate }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
    <app-pagination [page]="page()" [totalPages]="totalPages()" (pageChange)="pageChange.emit($event)" />
  `,
})
export class AdminTableComponent<T> {
  readonly columns = input.required<Column<T>[]>();
  readonly rows = input.required<T[]>();
  readonly loading = input(false);
  readonly page = input(1);
  readonly totalPages = input(1);
  readonly actions = input<TemplateRef<{ $implicit: T }>>();
  readonly pageChange = output<number>();

  trackBy(row: T): unknown {
    return (row as { id?: unknown }).id ?? row;
  }
}
