import { Injectable, computed, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

// ================================================================== Toasts

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: number;
  type: ToastType;
  message: string;
  title?: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly translate = inject(TranslateService);
  private nextId = 1;
  readonly toasts = signal<Toast[]>([]);

  success(message: string, title?: string): void { this.show('success', message, title); }
  error(message: string, title?: string): void { this.show('error', message, title, 6000); }
  info(message: string, title?: string): void { this.show('info', message, title); }
  warning(message: string, title?: string): void { this.show('warning', message, title); }

  /** Same as success/error but takes a translation key. */
  successKey(key: string, params?: Record<string, unknown>): void { this.success(this.translate.instant(key, params)); }
  errorKey(key: string, params?: Record<string, unknown>): void { this.error(this.translate.instant(key, params)); }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  private show(type: ToastType, message: string, title?: string, duration = 4000): void {
    if (!message) return;
    const id = this.nextId++;
    // Avoid stacking identical messages (e.g. several failed requests at once).
    if (this.toasts().some((t) => t.message === message && t.type === type)) return;
    this.toasts.update((list) => [...list.slice(-4), { id, type, message, title }]);
    setTimeout(() => this.dismiss(id), duration);
  }
}

// ================================================================== Global loading indicator

@Injectable({ providedIn: 'root' })
export class LoadingService {
  private readonly pending = signal(0);
  readonly isLoading = computed(() => this.pending() > 0);

  start(): void { this.pending.update((n) => n + 1); }
  stop(): void { this.pending.update((n) => Math.max(0, n - 1)); }
}

// ================================================================== Confirm dialog

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

interface ConfirmState extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

/** Promise-based confirmation dialog rendered by <app-confirm-dialog> in the root component. */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly state = signal<ConfirmState | null>(null);

  confirm(options: ConfirmOptions): Promise<boolean> {
    this.state()?.resolve(false);
    return new Promise<boolean>((resolve) => this.state.set({ ...options, resolve }));
  }

  close(result: boolean): void {
    this.state()?.resolve(result);
    this.state.set(null);
  }
}
