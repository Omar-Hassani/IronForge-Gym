import { DestroyRef, Directive, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { TranslateService } from '@ngx-translate/core';
import { Observable, Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { getErrorMessage } from '../../../core/http/interceptors';
import { PagedResult, QueryParams } from '../../../core/models/api.models';
import { CrudResource } from '../../../core/services/admin-api.service';
import { ConfirmService, ToastService } from '../../../core/services/ui.services';
import { applyServerErrors, validateForm } from '../../../core/utils/form.utils';

/**
 * Shared list + modal-form behaviour for admin CRUD pages:
 * paging, debounced search, filters, create/edit modal, delete with confirmation.
 */
@Directive()
export abstract class CrudPage<T extends { id: number }> {
  protected readonly toast = inject(ToastService);
  protected readonly confirm = inject(ConfirmService);
  protected readonly translate = inject(TranslateService);
  protected readonly destroyRef = inject(DestroyRef);

  protected abstract readonly resource: CrudResource<T>;
  protected abstract readonly form: FormGroup;
  /** Translation key of the entity name, e.g. 'admin.entities.trainer'. */
  protected abstract readonly entityKey: string;
  protected pageSize = 10;

  readonly page = signal(1);
  readonly loading = signal(true);
  readonly result = signal<PagedResult<T> | null>(null);
  readonly filters = signal<QueryParams>({});
  readonly modalOpen = signal(false);
  readonly editing = signal<T | null>(null);
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  private readonly search$ = new Subject<string>();
  private searchTerm = '';

  constructor() {
    this.search$.pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed()).subscribe((t) => {
      this.searchTerm = t;
      this.page.set(1);
      this.load();
    });
    // Defer the first load so subclass fields (resource, form) are initialised.
    queueMicrotask(() => this.load());
  }

  /** Fills the form for create (row = null) or edit. */
  protected abstract patchForm(row: T | null): void | Observable<unknown>;
  /** Builds the API request body from the form. */
  protected abstract payload(): unknown;

  onSearch(term: string): void { this.search$.next(term); }

  setFilter(key: string, value: string | number | boolean | null): void {
    this.filters.update((f) => ({ ...f, [key]: value === '' ? null : value }));
    this.page.set(1);
    this.load();
  }

  setPage(p: number): void {
    this.page.set(p);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.resource.list({ ...this.filters(), search: this.searchTerm, pageNumber: this.page(), pageSize: this.pageSize })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (r) => { this.result.set(r); this.loading.set(false); }, error: () => this.loading.set(false) });
  }

  openCreate(): void {
    this.open(null);
  }

  openEdit(row: T): void {
    this.open(row);
  }

  protected open(row: T | null): void {
    this.error.set(null);
    this.editing.set(row);
    this.form.reset();
    this.patchForm(row);
    this.modalOpen.set(true);
  }

  save(): void {
    this.error.set(null);
    if (!validateForm(this.form)) return;
    const row = this.editing();
    const request = row ? this.resource.update(row.id, this.payload()) : this.resource.create(this.payload());
    this.saving.set(true);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.modalOpen.set(false);
        this.toast.success(this.translate.instant(row ? 'admin.common.updated' : 'admin.common.created', { entity: this.translate.instant(this.entityKey) }));
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(applyServerErrors(this.form, err) ?? getErrorMessage(err, this.translate));
      },
    });
  }

  async remove(row: T, label: string): Promise<void> {
    const ok = await this.confirm.confirm({
      title: this.translate.instant('admin.common.deleteTitle', { entity: this.translate.instant(this.entityKey) }),
      message: this.translate.instant('admin.common.deleteText', { name: label }),
      confirmText: this.translate.instant('common.delete'),
      danger: true,
    });
    if (!ok) return;
    this.resource.remove(row.id).subscribe(() => {
      this.toast.success(this.translate.instant('admin.common.deleted', { entity: this.translate.instant(this.entityKey) }));
      if (this.result()?.items.length === 1 && this.page() > 1) this.page.update((p) => p - 1);
      this.load();
    });
  }
}
