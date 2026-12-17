import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, effect, inject, input, model, output, signal, viewChild } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ConfirmService, LoadingService, ToastService } from '../../core/services/ui.services';
import { IconComponent } from './icon.component';

// ================================================================== Spinner

@Component({
  selector: 'app-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex items-center justify-center" [class.py-16]="block()" role="status" [attr.aria-label]="'common.loading' | translate">
      <span class="inline-block animate-spin rounded-full border-ink-700 border-t-brand-500"
            [style.width.px]="size()" [style.height.px]="size()" [style.border-width.px]="size() / 9"></span>
    </div>
  `,
  imports: [TranslatePipe],
})
export class SpinnerComponent {
  readonly size = input(40);
  /** Adds vertical padding (for full-section loading states). */
  readonly block = input(true);
}

// ================================================================== Top progress bar

@Component({
  selector: 'app-progress-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading.isLoading()) {
      <div class="fixed inset-x-0 top-0 z-[100] h-0.5 overflow-hidden bg-brand-500/20">
        <div class="progress-indeterminate h-full w-1/3 bg-gradient-to-r from-brand-500 to-ember-500"></div>
      </div>
    }
  `,
  styles: `
    .progress-indeterminate { animation: slide 1.1s ease-in-out infinite; }
    @keyframes slide { from { transform: translateX(-100%); } to { transform: translateX(300%); } }
    :host-context([dir="rtl"]) .progress-indeterminate { animation-direction: reverse; }
  `,
})
export class ProgressBarComponent {
  protected readonly loading = inject(LoadingService);
}

// ================================================================== Toasts

@Component({
  selector: 'app-toast-container',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="pointer-events-none fixed bottom-4 end-4 z-[110] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3" aria-live="polite">
      @for (t of toasts.toasts(); track t.id) {
        <div class="pointer-events-auto flex animate-fade-up items-start gap-3 rounded-lg border bg-ink-850/95 p-4 shadow-2xl backdrop-blur"
             [class]="styles[t.type].border">
          <app-icon [name]="styles[t.type].icon" [size]="20" [class]="styles[t.type].text" />
          <div class="min-w-0 flex-1 text-sm">
            @if (t.title) { <p class="font-bold text-white">{{ t.title }}</p> }
            <p class="text-ink-100">{{ t.message }}</p>
          </div>
          <button type="button" class="text-ink-400 hover:text-white" (click)="toasts.dismiss(t.id)" aria-label="Close">
            <app-icon name="x" [size]="16" />
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  protected readonly toasts = inject(ToastService);
  protected readonly styles = {
    success: { icon: 'check-circle', text: 'text-emerald-400', border: 'border-emerald-500/40' },
    error: { icon: 'x-circle', text: 'text-red-400', border: 'border-red-500/40' },
    warning: { icon: 'alert', text: 'text-amber-400', border: 'border-amber-500/40' },
    info: { icon: 'info', text: 'text-sky-400', border: 'border-sky-500/40' },
  } as const;
}

// ================================================================== Confirm dialog

@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, IconComponent],
  template: `
    @if (confirm.state(); as s) {
      <div class="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" (click)="confirm.close(false)">
        <div class="card w-full max-w-md animate-fade-up p-6 shadow-2xl" role="alertdialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="flex items-start gap-4">
            <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
                  [class]="s.danger ? 'bg-red-500/15 text-red-400' : 'bg-brand-500/15 text-brand-400'">
              <app-icon [name]="s.danger ? 'alert' : 'info'" />
            </span>
            <div>
              <h3 class="text-lg font-bold text-white">{{ s.title }}</h3>
              <p class="mt-1 text-sm text-ink-300">{{ s.message }}</p>
            </div>
          </div>
          <div class="mt-6 flex justify-end gap-3">
            <button type="button" class="btn-ghost" (click)="confirm.close(false)">{{ s.cancelText ?? ('common.cancel' | translate) }}</button>
            <button type="button" [class]="s.danger ? 'btn-danger' : 'btn-primary'" (click)="confirm.close(true)">
              {{ s.confirmText ?? ('common.confirm' | translate) }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  protected readonly confirm = inject(ConfirmService);

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.confirm.state()) this.confirm.close(false);
  }
}

// ================================================================== Section heading

@Component({
  selector: 'app-section-heading',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-12" [class.text-center]="center()" [class.mx-auto]="center()" [class.max-w-2xl]="center()">
      @if (eyebrow()) { <p class="eyebrow mb-3">{{ eyebrow() }}</p> }
      <h2 class="text-3xl font-bold uppercase text-white sm:text-4xl lg:text-5xl">
        {{ title() }} @if (highlight()) { <span class="text-gradient">{{ highlight() }}</span> }
      </h2>
      @if (subtitle()) { <p class="mt-4 text-lg text-ink-300">{{ subtitle() }}</p> }
    </div>
  `,
})
export class SectionHeadingComponent {
  readonly eyebrow = input<string>();
  readonly title = input.required<string>();
  readonly highlight = input<string>();
  readonly subtitle = input<string>();
  readonly center = input(true);
}

// ================================================================== Inner page hero

@Component({
  selector: 'app-page-hero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="relative overflow-hidden border-b border-ink-800 pt-32 pb-16 sm:pt-40 sm:pb-20">
      <div class="absolute inset-0 bg-cover bg-center opacity-25" [style.background-image]="'url(' + image() + ')'"></div>
      <div class="absolute inset-0 bg-gradient-to-b from-ink-950/60 via-ink-950/80 to-ink-950"></div>
      <div class="absolute -top-24 start-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-brand-500/20 blur-3xl"></div>
      <div class="container-page relative text-center">
        @if (eyebrow()) { <p class="eyebrow mb-3">{{ eyebrow() }}</p> }
        <h1 class="animate-fade-up text-4xl font-bold uppercase text-white sm:text-5xl lg:text-6xl">{{ title() }}</h1>
        @if (subtitle()) { <p class="mx-auto mt-4 max-w-2xl text-lg text-ink-300">{{ subtitle() }}</p> }
      </div>
    </section>
  `,
})
export class PageHeroComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
  readonly eyebrow = input<string>();
  readonly image = input('https://images.unsplash.com/photo-1540497077202-7c8a3999166f?auto=format&fit=crop&w=1920&q=60');
}

// ================================================================== Empty state

@Component({
  selector: 'app-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="card flex flex-col items-center px-6 py-14 text-center">
      <span class="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-ink-800 text-ink-400">
        <app-icon [name]="icon()" [size]="26" />
      </span>
      <p class="text-lg font-semibold text-white">{{ title() }}</p>
      @if (message()) { <p class="mt-1 max-w-md text-sm text-ink-400">{{ message() }}</p> }
      <div class="mt-5"><ng-content /></div>
    </div>
  `,
})
export class EmptyStateComponent {
  readonly icon = input('info');
  readonly title = input.required<string>();
  readonly message = input<string>();
}

// ================================================================== Pagination

@Component({
  selector: 'app-pagination',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, TranslatePipe],
  template: `
    @if (totalPages() > 1) {
      <nav class="mt-10 flex items-center justify-center gap-1.5" [attr.aria-label]="'common.pagination' | translate">
        <button type="button" class="btn-ghost btn-sm" [disabled]="page() <= 1" (click)="go(page() - 1)" [attr.aria-label]="'common.previous' | translate">
          <app-icon name="chevron-left" [size]="18" [flip]="true" />
        </button>
        @for (p of pages(); track $index) {
          @if (p === null) {
            <span class="px-2 text-ink-500">…</span>
          } @else {
            <button type="button" class="h-9 min-w-9 rounded-md px-2 text-sm font-semibold transition"
                    [class]="p === page() ? 'bg-brand-500 text-white' : 'text-ink-300 hover:bg-ink-800'"
                    (click)="go(p)">{{ p }}</button>
          }
        }
        <button type="button" class="btn-ghost btn-sm" [disabled]="page() >= totalPages()" (click)="go(page() + 1)" [attr.aria-label]="'common.next' | translate">
          <app-icon name="chevron-right" [size]="18" [flip]="true" />
        </button>
      </nav>
    }
  `,
})
export class PaginationComponent {
  readonly page = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly pageChange = output<number>();

  protected readonly pages = computed<(number | null)[]>(() => {
    const total = this.totalPages();
    const current = this.page();
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    const set = new Set([1, total, current - 1, current, current + 1].filter((p) => p >= 1 && p <= total));
    const sorted = [...set].sort((a, b) => a - b);
    const result: (number | null)[] = [];
    sorted.forEach((p, i) => {
      if (i > 0 && p - sorted[i - 1] > 1) result.push(null);
      result.push(p);
    });
    return result;
  });

  go(p: number): void {
    if (p >= 1 && p <= this.totalPages() && p !== this.page()) this.pageChange.emit(p);
  }
}

// ================================================================== Form field error

const VALIDATION_KEYS: Record<string, string> = {
  required: 'validation.required',
  email: 'validation.email',
  minlength: 'validation.minLength',
  maxlength: 'validation.maxLength',
  min: 'validation.min',
  max: 'validation.max',
  pattern: 'validation.pattern',
  passwordStrength: 'validation.passwordStrength',
  mismatch: 'validation.mismatch',
};

/** Shows the first translated validation error of a control once it is touched. */
@Component({
  selector: 'app-field-error',
  changeDetection: ChangeDetectionStrategy.Default,
  imports: [TranslatePipe],
  template: `
    @if (control()?.touched && control()?.errors; as errors) {
      @if (errors['server']) {
        <p class="form-error">{{ errors['server'] }}</p>
      } @else if (firstKey(errors); as key) {
        <p class="form-error">{{ messageKey(key) | translate: params(errors[key]) }}</p>
      }
    }
  `,
})
export class FieldErrorComponent {
  readonly control = input<AbstractControl | null>();

  firstKey(errors: Record<string, unknown>): string | null {
    return Object.keys(errors)[0] ?? null;
  }

  messageKey(key: string): string {
    return VALIDATION_KEYS[key] ?? 'validation.invalid';
  }

  params(error: unknown): Record<string, unknown> {
    const e = error as Record<string, unknown> | null;
    return { length: e?.['requiredLength'] ?? '', min: e?.['min'] ?? '', max: e?.['max'] ?? '' };
  }
}

// ================================================================== Before / after slider

@Component({
  selector: 'app-before-after',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <div class="group relative aspect-[4/5] select-none overflow-hidden rounded-xl bg-ink-800" dir="ltr">
      <img [src]="after()" [alt]="alt() + ' – after'" class="absolute inset-0 h-full w-full object-cover" loading="lazy" draggable="false" />
      <div class="absolute inset-0 overflow-hidden" [style.clip-path]="'inset(0 ' + (100 - position()) + '% 0 0)'">
        <img [src]="before()" [alt]="alt() + ' – before'" class="absolute inset-0 h-full w-full object-cover grayscale-[30%]" loading="lazy" draggable="false" />
      </div>

      <span class="absolute start-3 top-3 rounded bg-black/70 px-2 py-1 text-xs font-bold uppercase text-white">{{ 'transformations.before' | translate }}</span>
      <span class="absolute end-3 top-3 rounded bg-brand-500 px-2 py-1 text-xs font-bold uppercase text-white">{{ 'transformations.after' | translate }}</span>

      <div class="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_12px_rgba(0,0,0,0.6)]" [style.left.%]="position()">
        <div class="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-brand-500 text-white shadow-lg">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m9 18-6-6 6-6M15 6l6 6-6 6"/></svg>
        </div>
      </div>

      <input type="range" min="0" max="100" step="0.5" class="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
             [value]="position()" (input)="position.set(+$any($event.target).value)"
             [attr.aria-label]="'transformations.compare' | translate" />
    </div>
  `,
})
export class BeforeAfterComponent {
  readonly before = input.required<string>();
  readonly after = input.required<string>();
  readonly alt = input('');
  readonly position = model(50);
}

// ================================================================== Image with fallback

@Component({
  selector: 'app-img',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (!failed() && src()) {
      <img [src]="src()" [alt]="alt()" [class]="imgClass()" loading="lazy" (error)="failed.set(true)" />
    } @else {
      <div [class]="imgClass()" class="flex items-center justify-center bg-gradient-to-br from-ink-800 to-ink-900 text-ink-600">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m6.5 6.5 11 11"/><path d="m21 21-1-1"/><path d="m3 3 1 1"/><path d="m18 22 4-4"/><path d="m2 6 4-4"/><path d="m3 10 7-7"/><path d="m14 21 7-7"/></svg>
      </div>
    }
  `,
})
export class ImgComponent {
  readonly src = input<string | null | undefined>();
  readonly alt = input('');
  readonly imgClass = input('h-full w-full object-cover');
  protected readonly failed = signal(false);

  constructor() {
    // Reset the error state when the source changes.
    effect(() => {
      this.src();
      this.failed.set(false);
    });
  }
}

// ================================================================== Scroll reveal helper (adds fade-up when visible)

@Component({
  selector: 'app-reveal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `<div #box [class.opacity-0]="!visible()" [class.animate-fade-up]="visible()"><ng-content /></div>`,
})
export class RevealComponent {
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  protected readonly visible = signal(false);

  constructor() {
    effect((onCleanup) => {
      const el = this.box().nativeElement;
      if (!('IntersectionObserver' in window)) {
        this.visible.set(true);
        return;
      }
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            this.visible.set(true);
            observer.disconnect();
          }
        },
        { threshold: 0.12 },
      );
      observer.observe(el);
      onCleanup(() => observer.disconnect());
    });
  }
}
