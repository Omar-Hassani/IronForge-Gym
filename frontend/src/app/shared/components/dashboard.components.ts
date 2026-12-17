import { ChangeDetectionStrategy, Component, HostListener, computed, inject, input, model, output, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/ui.services';
import { ImageUrlPipe } from '../pipes/format.pipes';
import { IconComponent } from './icon.component';

// ================================================================== Page header

@Component({
  selector: 'app-dash-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-3xl font-bold uppercase text-white">{{ title() }}</h1>
        @if (subtitle()) { <p class="mt-1 text-ink-400">{{ subtitle() }}</p> }
      </div>
      <div class="flex flex-wrap gap-2"><ng-content /></div>
    </div>
  `,
})
export class DashHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
}

// ================================================================== Stat card

@Component({
  selector: 'app-stat-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="card relative overflow-hidden p-5">
      <div class="absolute -end-6 -top-6 h-24 w-24 rounded-full opacity-10" [class]="accentBg()"></div>
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <p class="text-sm font-semibold text-ink-400">{{ label() }}</p>
          <p class="mt-2 truncate font-display text-3xl font-bold text-white"><span dir="ltr" class="inline-block">{{ value() }}</span></p>
          @if (hint()) { <p class="mt-1 text-xs" [class]="hintClass()">{{ hint() }}</p> }
        </div>
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg" [class]="accentSoft()">
          <app-icon [name]="icon()" [size]="22" />
        </span>
      </div>
    </div>
  `,
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly icon = input('activity');
  readonly hint = input<string>();
  readonly hintClass = input('text-ink-500');
  readonly accent = input<'brand' | 'emerald' | 'amber' | 'sky'>('brand');

  private readonly palette = {
    brand: ['bg-brand-500', 'bg-brand-500/15 text-brand-400'],
    emerald: ['bg-emerald-500', 'bg-emerald-500/15 text-emerald-400'],
    amber: ['bg-amber-500', 'bg-amber-500/15 text-amber-400'],
    sky: ['bg-sky-500', 'bg-sky-500/15 text-sky-400'],
  } as const;
  protected readonly accentBg = computed(() => this.palette[this.accent()][0]);
  protected readonly accentSoft = computed(() => this.palette[this.accent()][1]);
}

// ================================================================== Modal

@Component({
  selector: 'app-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, TranslatePipe],
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" (click)="close()">
        <div class="card flex max-h-[92vh] w-full animate-fade-up flex-col rounded-b-none shadow-2xl sm:rounded-xl" [class]="widthClass()"
             role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between border-b border-ink-700 px-6 py-4">
            <h2 class="text-xl font-bold text-white">{{ title() }}</h2>
            <button type="button" class="text-ink-400 hover:text-white" (click)="close()" [attr.aria-label]="'common.close' | translate">
              <app-icon name="x" />
            </button>
          </div>
          <div class="overflow-y-auto p-6"><ng-content /></div>
        </div>
      </div>
    }
  `,
})
export class ModalComponent {
  readonly open = model(false);
  readonly title = input.required<string>();
  readonly size = input<'md' | 'lg' | 'xl'>('md');
  readonly closed = output<void>();
  protected readonly widthClass = computed(() => ({ md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' })[this.size()]);

  close(): void {
    this.open.set(false);
    this.closed.emit();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open()) this.close();
  }
}

// ================================================================== Image upload

/** Uploads an image to /api/uploads and exposes the resulting URL through two-way binding. */
@Component({
  selector: 'app-image-upload',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, TranslatePipe, ImageUrlPipe],
  template: `
    <div class="flex items-center gap-4">
      <div class="relative shrink-0 overflow-hidden border border-ink-700 bg-ink-850" [class]="shapeClass()">
        @if (url()) {
          <img [src]="url() | imageUrl" alt="" class="h-full w-full object-cover" />
        } @else {
          <div class="flex h-full w-full items-center justify-center text-ink-600"><app-icon name="image" [size]="28" /></div>
        }
        @if (uploading()) {
          <div class="absolute inset-0 flex items-center justify-center bg-black/60">
            <span class="h-6 w-6 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
          </div>
        }
      </div>
      <div class="flex flex-wrap gap-2">
        <label class="btn-outline btn-sm cursor-pointer">
          <app-icon name="upload" [size]="14" />{{ 'upload.choose' | translate }}
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="sr-only" (change)="onFile($event)" [disabled]="uploading()" />
        </label>
        @if (url()) {
          <button type="button" class="btn-ghost btn-sm" (click)="url.set(null)">{{ 'upload.remove' | translate }}</button>
        }
        <p class="w-full text-xs text-ink-500">{{ 'upload.hint' | translate }}</p>
      </div>
    </div>
  `,
})
export class ImageUploadComponent {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  readonly url = model<string | null>(null);
  readonly folder = input.required<string>();
  readonly shape = input<'circle' | 'square' | 'wide'>('square');
  protected readonly uploading = signal(false);
  protected readonly shapeClass = computed(() =>
    ({ circle: 'h-20 w-20 rounded-full', square: 'h-24 w-24 rounded-lg', wide: 'h-24 w-40 rounded-lg' })[this.shape()]);

  onFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      this.toast.errorKey('upload.tooLarge');
      return;
    }
    this.uploading.set(true);
    this.api.upload(file, this.folder()).subscribe({
      next: (url) => { this.url.set(url); this.uploading.set(false); },
      error: () => this.uploading.set(false),
    });
  }
}

// ================================================================== Status badge

const STATUS_STYLES: Record<string, string> = {
  Active: 'badge-success', Completed: 'badge-success', Attended: 'badge-success', Booked: 'badge-brand',
  Pending: 'badge-warning', Expired: 'badge-muted', Cancelled: 'badge-muted', Failed: 'badge-muted',
  Refunded: 'badge-muted', NoShow: 'badge-muted', None: 'badge-muted',
};

@Component({
  selector: 'app-status-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `<span [class]="cls()">{{ 'status.' + status() | translate }}</span>`,
})
export class StatusBadgeComponent {
  readonly status = input.required<string>();
  protected readonly cls = computed(() => STATUS_STYLES[this.status()] ?? 'badge-muted');
}
