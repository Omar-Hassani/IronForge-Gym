import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Subject, debounceTime } from 'rxjs';
import { PagedResult } from '../../core/models/api.models';
import { BlogPostListItem, Testimonial, Transformation } from '../../core/models/domain.models';
import { AdminApiService, ContactMessage } from '../../core/services/admin-api.service';
import { ConfirmService, ToastService } from '../../core/services/ui.services';
import { DashHeaderComponent, ImageUploadComponent, ModalComponent } from '../../shared/components/dashboard.components';
import { IconComponent } from '../../shared/components/icon.component';
import { BeforeAfterComponent, FieldErrorComponent, PaginationComponent, SpinnerComponent } from '../../shared/components/ui.components';
import { ImageUrlPipe, TimeAgoPipe } from '../../shared/pipes/format.pipes';
import { AdminTableComponent, Column } from './shared/admin-table.component';
import { CrudPage } from './shared/crud-page';

const FORM_FOOTER = `
  @if (error()) { <p class="rounded-md bg-red-500/10 p-3 text-sm text-red-400 sm:col-span-2">{{ error() }}</p> }
  <div class="flex justify-end gap-3 sm:col-span-2">
    <button type="button" class="btn-ghost" (click)="modalOpen.set(false)">{{ 'common.cancel' | translate }}</button>
    <button type="submit" class="btn-primary" [disabled]="saving()">{{ 'common.save' | translate }}</button>
  </div>`;

// ================================================================== Transformations

@Component({
  selector: 'app-admin-transformations',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, TranslatePipe, IconComponent, DashHeaderComponent, ModalComponent, ImageUploadComponent, FieldErrorComponent,
    SpinnerComponent, PaginationComponent, BeforeAfterComponent, ImageUrlPipe],
  template: `
    <app-dash-header [title]="'admin.nav.transformations' | translate" [subtitle]="'admin.transformations.subtitle' | translate">
      <button type="button" class="btn-primary" (click)="openCreate()"><app-icon name="plus" [size]="16" />{{ 'admin.transformations.new' | translate }}</button>
    </app-dash-header>

    @if (loading() && !result()) {
      <app-spinner />
    } @else {
      <div class="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        @for (t of result()?.items ?? []; track t.id) {
          <article class="card overflow-hidden">
            <app-before-after [before]="t.beforeImageUrl | imageUrl" [after]="t.afterImageUrl | imageUrl" [alt]="t.title" />
            <div class="p-4">
              <div class="flex items-start justify-between gap-2">
                <h3 class="font-bold text-white">{{ t.title }}</h3>
                @if (t.isFeatured) { <span class="badge-brand shrink-0">{{ 'admin.transformations.featured' | translate }}</span> }
              </div>
              <p class="mt-1 text-xs text-ink-400">{{ 'transformations.inWeeks' | translate: { count: t.durationWeeks } }}</p>
              <div class="mt-3 flex gap-2">
                <button type="button" class="btn-outline btn-sm flex-1" (click)="openEdit(t)"><app-icon name="pencil" [size]="14" />{{ 'common.edit' | translate }}</button>
                <button type="button" class="btn-ghost btn-sm text-red-400" (click)="remove(t, t.title)" [attr.aria-label]="'common.delete' | translate"><app-icon name="trash" [size]="14" /></button>
              </div>
            </div>
          </article>
        } @empty {
          <p class="col-span-full py-10 text-center text-ink-500">{{ 'admin.common.empty' | translate }}</p>
        }
      </div>
      <app-pagination [page]="page()" [totalPages]="result()?.totalPages ?? 1" (pageChange)="setPage($event)" />
    }

    <app-modal [(open)]="modalOpen" [title]="(editing() ? 'admin.transformations.edit' : 'admin.transformations.new') | translate" size="lg">
      <form [formGroup]="form" (ngSubmit)="save()" class="grid gap-4 sm:grid-cols-2" novalidate>
        <div><label class="form-label">{{ 'transformations.before' | translate }} *</label><app-image-upload folder="transformations" [(url)]="before" /></div>
        <div><label class="form-label">{{ 'transformations.after' | translate }} *</label><app-image-upload folder="transformations" [(url)]="after" /></div>
        <div><label class="form-label" for="tr-title">{{ 'admin.fields.title' | translate }} *</label><input id="tr-title" class="form-control" formControlName="title" /><app-field-error [control]="form.controls.title" /></div>
        <div><label class="form-label" for="tr-weeks">{{ 'admin.programs.weeks' | translate }} *</label><input id="tr-weeks" type="number" min="1" class="form-control" formControlName="durationWeeks" /><app-field-error [control]="form.controls.durationWeeks" /></div>
        <div class="sm:col-span-2"><label class="form-label" for="tr-desc">{{ 'admin.fields.description' | translate }}</label><textarea id="tr-desc" rows="3" class="form-control" formControlName="description"></textarea></div>
        <label class="flex items-center gap-3 text-sm text-ink-300 sm:col-span-2"><input type="checkbox" class="h-4 w-4 accent-brand-500" formControlName="isFeatured" />{{ 'admin.transformations.featuredHint' | translate }}</label>
        ${FORM_FOOTER}
      </form>
    </app-modal>
  `,
})
export class AdminTransformationsPage extends CrudPage<Transformation> {
  protected readonly resource = inject(AdminApiService).transformations;
  protected readonly entityKey = 'admin.entities.transformation';
  protected override pageSize = 12;
  protected readonly before = signal<string | null>(null);
  protected readonly after = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).group({
    title: ['', [Validators.required, Validators.maxLength(150)]],
    durationWeeks: [12 as number | null, [Validators.required, Validators.min(1), Validators.max(520)]],
    description: ['' as string | null, Validators.maxLength(2000)],
    isFeatured: [false],
  });

  protected patchForm(t: Transformation | null): void {
    this.before.set(t?.beforeImageUrl ?? null);
    this.after.set(t?.afterImageUrl ?? null);
    this.form.patchValue(t ?? { durationWeeks: 12, isFeatured: false });
  }

  protected payload(): unknown {
    return { ...this.form.getRawValue(), beforeImageUrl: this.before() ?? '', afterImageUrl: this.after() ?? '' };
  }

  override save(): void {
    if (!this.before() || !this.after()) {
      this.error.set(this.translate.instant('admin.transformations.imagesRequired'));
      return;
    }
    super.save();
  }
}

// ================================================================== Blog

@Component({
  selector: 'app-admin-blog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, IconComponent, DashHeaderComponent, ModalComponent, ImageUploadComponent, FieldErrorComponent, AdminTableComponent],
  template: `
    <app-dash-header [title]="'admin.nav.blog' | translate" [subtitle]="'admin.blog.subtitle' | translate">
      <button type="button" class="btn-primary" (click)="openCreate()"><app-icon name="plus" [size]="16" />{{ 'admin.blog.new' | translate }}</button>
    </app-dash-header>
    <div class="mb-4 flex flex-wrap gap-2">
      <input type="search" class="form-control !w-64" [placeholder]="'admin.common.search' | translate" (input)="onSearch($any($event.target).value)" />
      <select class="form-control !w-40" (change)="setFilter('isPublished', $any($event.target).value)">
        <option value="">{{ 'admin.common.all' | translate }}</option>
        <option value="true">{{ 'admin.blog.published' | translate }}</option>
        <option value="false">{{ 'admin.blog.draft' | translate }}</option>
      </select>
    </div>
    <app-admin-table [columns]="columns" [rows]="result()?.items ?? []" [loading]="loading()" [page]="page()" [totalPages]="result()?.totalPages ?? 1"
                     [actions]="actions" (pageChange)="setPage($event)" />
    <ng-template #actions let-row>
      @if (row.isPublished) {
        <a [routerLink]="['/blog', row.slug]" target="_blank" class="rounded p-1.5 text-ink-400 hover:bg-ink-800 hover:text-white" [title]="'admin.common.view' | translate"><app-icon name="eye" [size]="16" /></a>
      }
      <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-ink-800 hover:text-white" (click)="openEdit(row)" [title]="'common.edit' | translate"><app-icon name="pencil" [size]="16" /></button>
      <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-red-500/10 hover:text-red-400" (click)="remove(row, row.title)" [title]="'common.delete' | translate"><app-icon name="trash" [size]="16" /></button>
    </ng-template>

    <app-modal [(open)]="modalOpen" [title]="(editing() ? 'admin.blog.edit' : 'admin.blog.new') | translate" size="xl">
      <form [formGroup]="form" (ngSubmit)="save()" class="grid gap-4 sm:grid-cols-2" novalidate>
        <div class="sm:col-span-2"><app-image-upload folder="blog" shape="wide" [(url)]="cover" /></div>
        <div class="sm:col-span-2"><label class="form-label" for="b-title">{{ 'admin.fields.title' | translate }} *</label><input id="b-title" class="form-control" formControlName="title" /><app-field-error [control]="form.controls.title" /></div>
        <div><label class="form-label" for="b-slug">Slug</label><input id="b-slug" class="form-control" formControlName="slug" [placeholder]="'admin.blog.slugHint' | translate" dir="auto" /><app-field-error [control]="form.controls.slug" /></div>
        <div><label class="form-label" for="b-date">{{ 'admin.blog.publishDate' | translate }}</label><input id="b-date" type="date" class="form-control" formControlName="publishedDate" /></div>
        <div class="sm:col-span-2"><label class="form-label" for="b-summary">{{ 'admin.blog.summary' | translate }}</label><textarea id="b-summary" rows="2" class="form-control" formControlName="summary"></textarea><app-field-error [control]="form.controls.summary" /></div>
        <div class="sm:col-span-2">
          <div class="mb-1.5 flex items-center justify-between">
            <label class="form-label !mb-0" for="b-content">{{ 'admin.blog.content' | translate }} *</label>
            <div class="flex gap-1">
              @for (t of tags; track t.label) {
                <button type="button" class="rounded border border-ink-700 px-2 py-0.5 font-mono text-xs text-ink-300 hover:border-brand-500" (click)="wrap(t.open, t.close)">{{ t.label }}</button>
              }
              <button type="button" class="ms-2 rounded border px-2 py-0.5 text-xs" [class]="preview() ? 'border-brand-500 text-brand-400' : 'border-ink-700 text-ink-300'" (click)="preview.set(!preview())">{{ 'admin.blog.preview' | translate }}</button>
            </div>
          </div>
          @if (preview()) {
            <div class="prose-gym max-h-96 overflow-y-auto rounded-md border border-ink-700 bg-ink-850 p-4" [innerHTML]="form.controls.content.value"></div>
          } @else {
            <textarea #content id="b-content" rows="12" class="form-control font-mono text-sm" formControlName="content" dir="auto"></textarea>
          }
          <p class="mt-1 text-xs text-ink-500">{{ 'admin.blog.htmlHint' | translate }}</p>
          <app-field-error [control]="form.controls.content" />
        </div>
        <label class="flex items-center gap-3 text-sm text-ink-300 sm:col-span-2"><input type="checkbox" class="h-4 w-4 accent-brand-500" formControlName="isPublished" />{{ 'admin.blog.publish' | translate }}</label>
        ${FORM_FOOTER}
      </form>
    </app-modal>
  `,
})
export class AdminBlogPage extends CrudPage<BlogPostListItem> {
  private readonly api = inject(AdminApiService);
  protected readonly resource = this.api.blog;
  protected readonly entityKey = 'admin.entities.post';
  protected readonly cover = signal<string | null>(null);
  protected readonly preview = signal(false);
  protected readonly tags = [
    { label: 'H2', open: '<h2>', close: '</h2>' }, { label: 'P', open: '<p>', close: '</p>' }, { label: 'B', open: '<strong>', close: '</strong>' },
    { label: 'UL', open: '<ul>\n  <li>', close: '</li>\n</ul>' }, { label: '❝', open: '<blockquote>', close: '</blockquote>' },
  ];

  protected readonly columns: Column<BlogPostListItem>[] = [
    { header: '', value: (p) => p.coverImageUrl, type: 'image' },
    { header: 'admin.fields.title', value: (p) => p.title, type: 'strong', sub: (p) => '/' + p.slug },
    { header: 'admin.blog.publishDate', value: (p) => p.publishedDate, type: 'date', hideSm: true },
    { header: 'admin.blog.published', value: (p) => p.isPublished, type: 'bool' },
  ];

  protected readonly form = inject(FormBuilder).group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    slug: ['' as string | null, [Validators.maxLength(200), Validators.pattern(/^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u)]],
    summary: ['' as string | null, Validators.maxLength(500)],
    content: ['', Validators.required],
    publishedDate: [null as string | null],
    isPublished: [true],
  });

  protected patchForm(p: BlogPostListItem | null): void {
    this.preview.set(false);
    this.cover.set(p?.coverImageUrl ?? null);
    this.form.patchValue({ isPublished: true });
    if (!p) return;
    this.api.getBlogPost(p.id).subscribe((post) => this.form.patchValue({
      title: post.title, slug: post.slug, summary: post.summary, content: post.content,
      publishedDate: post.publishedDate?.slice(0, 10) ?? null, isPublished: post.isPublished,
    }));
  }

  protected payload(): unknown {
    const v = this.form.getRawValue();
    return { ...v, slug: v.slug || null, summary: v.summary || null, coverImageUrl: this.cover(), publishedDate: v.publishedDate ? `${v.publishedDate}T08:00:00Z` : null };
  }

  /** Wraps the selected text in the content textarea with an HTML tag. */
  wrap(open: string, close: string): void {
    const el = document.getElementById('b-content') as HTMLTextAreaElement | null;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const next = value.slice(0, s) + open + value.slice(s, e) + close + value.slice(e);
    this.form.controls.content.setValue(next);
    queueMicrotask(() => { el.focus(); el.setSelectionRange(s + open.length, e + open.length); });
  }
}

// ================================================================== Testimonials

@Component({
  selector: 'app-admin-testimonials',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, TranslatePipe, IconComponent, DashHeaderComponent, ModalComponent, ImageUploadComponent, FieldErrorComponent, AdminTableComponent],
  template: `
    <app-dash-header [title]="'admin.nav.testimonials' | translate" [subtitle]="'admin.testimonials.subtitle' | translate">
      <button type="button" class="btn-primary" (click)="openCreate()"><app-icon name="plus" [size]="16" />{{ 'admin.testimonials.new' | translate }}</button>
    </app-dash-header>
    <app-admin-table [columns]="columns" [rows]="result()?.items ?? []" [loading]="loading()" [actions]="actions" />
    <ng-template #actions let-row>
      <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-ink-800 hover:text-white" (click)="openEdit(row)" [title]="'common.edit' | translate"><app-icon name="pencil" [size]="16" /></button>
      <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-red-500/10 hover:text-red-400" (click)="remove(row, row.name)" [title]="'common.delete' | translate"><app-icon name="trash" [size]="16" /></button>
    </ng-template>

    <app-modal [(open)]="modalOpen" [title]="(editing() ? 'admin.testimonials.edit' : 'admin.testimonials.new') | translate">
      <form [formGroup]="form" (ngSubmit)="save()" class="grid gap-4 sm:grid-cols-2" novalidate>
        <div class="sm:col-span-2"><app-image-upload folder="testimonials" shape="circle" [(url)]="image" /></div>
        <div><label class="form-label" for="ts-name">{{ 'admin.fields.name' | translate }} *</label><input id="ts-name" class="form-control" formControlName="name" /><app-field-error [control]="form.controls.name" /></div>
        <div><label class="form-label" for="ts-role">{{ 'admin.testimonials.role' | translate }}</label><input id="ts-role" class="form-control" formControlName="role" /></div>
        <div class="sm:col-span-2"><label class="form-label" for="ts-content">{{ 'admin.testimonials.quote' | translate }} *</label><textarea id="ts-content" rows="3" class="form-control" formControlName="content"></textarea><app-field-error [control]="form.controls.content" /></div>
        <div>
          <label class="form-label" for="ts-rating">{{ 'admin.testimonials.rating' | translate }}</label>
          <select id="ts-rating" class="form-control" formControlName="rating">@for (r of [5, 4, 3, 2, 1]; track r) { <option [ngValue]="r">{{ '★'.repeat(r) }}</option> }</select>
        </div>
        <label class="flex items-center gap-3 self-end text-sm text-ink-300"><input type="checkbox" class="h-4 w-4 accent-brand-500" formControlName="isActive" />{{ 'admin.common.visibleOnSite' | translate }}</label>
        ${FORM_FOOTER}
      </form>
    </app-modal>
  `,
})
export class AdminTestimonialsPage extends CrudPage<Testimonial> {
  protected readonly resource = inject(AdminApiService).testimonials;
  protected readonly entityKey = 'admin.entities.testimonial';
  protected readonly image = signal<string | null>(null);

  protected readonly columns: Column<Testimonial>[] = [
    { header: '', value: (t) => t.imageUrl, type: 'image' },
    { header: 'admin.fields.name', value: (t) => t.name, type: 'strong', sub: (t) => t.role },
    { header: 'admin.testimonials.quote', value: (t) => (t.content.length > 60 ? t.content.slice(0, 60) + '…' : t.content), hideSm: true },
    { header: 'admin.testimonials.rating', value: (t) => '★'.repeat(t.rating) },
    { header: 'admin.common.visibleOnSite', value: (t) => t.isActive, type: 'bool' },
  ];

  protected readonly form = inject(FormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    role: ['' as string | null, Validators.maxLength(100)],
    content: ['', [Validators.required, Validators.maxLength(1000)]],
    rating: [5],
    isActive: [true],
  });

  protected patchForm(t: Testimonial | null): void {
    this.image.set(t?.imageUrl ?? null);
    this.form.patchValue(t ?? { rating: 5, isActive: true });
  }

  protected payload(): unknown {
    const v = this.form.getRawValue();
    return { ...v, role: v.role || null, imageUrl: this.image() };
  }
}

// ================================================================== Contact messages

@Component({
  selector: 'app-admin-messages',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, IconComponent, DashHeaderComponent, ModalComponent, SpinnerComponent, PaginationComponent, TimeAgoPipe],
  template: `
    <app-dash-header [title]="'admin.nav.messages' | translate" [subtitle]="'admin.messages.subtitle' | translate" />

    <div class="mb-4 flex flex-wrap gap-2">
      <input type="search" class="form-control !w-64" [placeholder]="'admin.common.search' | translate" (input)="search$.next($any($event.target).value)" />
      <div class="inline-flex rounded-lg border border-ink-700 bg-ink-900 p-1">
        @for (f of readFilters; track f.key) {
          <button type="button" class="rounded-md px-3 py-1.5 text-sm font-bold transition" [class]="isRead() === f.value ? 'bg-brand-500 text-white' : 'text-ink-300 hover:text-white'"
                  (click)="isRead.set(f.value); page.set(1); load()">{{ f.key | translate }}</button>
        }
      </div>
    </div>

    @if (result() === null) {
      <app-spinner />
    } @else {
      <div class="card divide-y divide-ink-800 overflow-hidden">
        @for (m of result()!.items; track m.id) {
          <button type="button" class="flex w-full items-start gap-4 p-4 text-start transition hover:bg-ink-850" (click)="open(m)">
            <span class="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" [class]="m.isRead ? 'bg-transparent' : 'bg-brand-500'"></span>
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-baseline justify-between gap-2">
                <p class="font-semibold" [class]="m.isRead ? 'text-ink-300' : 'text-white'">{{ m.name }} <span class="text-xs font-normal text-ink-500" dir="ltr">&lt;{{ m.email }}&gt;</span></p>
                <span class="text-xs text-ink-500">{{ m.createdAt | timeAgo }}</span>
              </div>
              @if (m.subject) { <p class="text-sm font-semibold text-ink-100">{{ m.subject }}</p> }
              <p class="truncate text-sm text-ink-400" dir="auto">{{ m.message }}</p>
            </div>
          </button>
        } @empty {
          <p class="py-12 text-center text-ink-500">{{ 'admin.messages.empty' | translate }}</p>
        }
      </div>
      <app-pagination [page]="page()" [totalPages]="result()!.totalPages" (pageChange)="page.set($event); load()" />
    }

    <app-modal [(open)]="viewOpen" [title]="selected()?.subject || ('admin.messages.message' | translate)" size="lg">
      @if (selected(); as m) {
        <div class="mb-4 grid gap-2 text-sm sm:grid-cols-2">
          <p><span class="text-ink-500">{{ 'contact.name' | translate }}:</span> <b class="text-white">{{ m.name }}</b></p>
          <p><span class="text-ink-500">{{ 'contact.email' | translate }}:</span> <a [href]="'mailto:' + m.email" class="text-brand-400" dir="ltr">{{ m.email }}</a></p>
          @if (m.phone) { <p><span class="text-ink-500">{{ 'contact.phone' | translate }}:</span> <span class="text-white" dir="ltr">{{ m.phone }}</span></p> }
          <p><span class="text-ink-500">{{ 'payments.date' | translate }}:</span> <span class="text-white">{{ m.createdAt | timeAgo }}</span></p>
        </div>
        <p class="whitespace-pre-line rounded-lg bg-ink-850 p-4 leading-7 text-ink-100" dir="auto">{{ m.message }}</p>
        <div class="mt-6 flex flex-wrap justify-end gap-2">
          <button type="button" class="btn-ghost btn-sm text-red-400" (click)="remove(m)"><app-icon name="trash" [size]="14" />{{ 'common.delete' | translate }}</button>
          <button type="button" class="btn-ghost btn-sm" (click)="markUnread(m)">{{ 'admin.messages.markUnread' | translate }}</button>
          @if (m.phone) {
            <a [href]="'https://wa.me/' + m.phone.replace('+', '').replaceAll(' ', '')" target="_blank" rel="noopener" class="btn btn-sm bg-[#25D366] text-white"><app-icon name="whatsapp" [size]="14" />WhatsApp</a>
          }
          <a [href]="'mailto:' + m.email + '?subject=' + encode('Re: ' + (m.subject || 'IronForge Gym'))" class="btn-primary btn-sm"><app-icon name="mail" [size]="14" />{{ 'admin.messages.reply' | translate }}</a>
        </div>
      }
    </app-modal>
  `,
})
export class AdminMessagesPage {
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly readFilters = [
    { key: 'admin.messages.unread', value: false as boolean | null },
    { key: 'admin.common.all', value: null as boolean | null },
  ];
  protected readonly isRead = signal<boolean | null>(null);
  protected readonly page = signal(1);
  protected readonly result = signal<PagedResult<ContactMessage> | null>(null);
  protected readonly selected = signal<ContactMessage | null>(null);
  protected readonly viewOpen = signal(false);
  protected readonly search$ = new Subject<string>();
  private term = '';
  protected readonly encode = encodeURIComponent;

  constructor() {
    this.search$.pipe(debounceTime(350), takeUntilDestroyed()).subscribe((t) => { this.term = t; this.page.set(1); this.load(); });
    this.load();
  }

  load(): void {
    this.api.getMessages({ isRead: this.isRead(), search: this.term, pageNumber: this.page(), pageSize: 15 })
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe((r) => this.result.set(r));
  }

  open(m: ContactMessage): void {
    this.selected.set(m);
    this.viewOpen.set(true);
    if (!m.isRead) this.api.openMessage(m.id).subscribe(() => this.load()); // opening marks it as read
  }

  markUnread(m: ContactMessage): void {
    this.api.setMessageRead(m.id, false).subscribe(() => { this.viewOpen.set(false); this.load(); });
  }

  async remove(m: ContactMessage): Promise<void> {
    const ok = await this.confirm.confirm({
      title: this.translate.instant('admin.common.deleteTitle', { entity: this.translate.instant('admin.entities.message') }),
      message: this.translate.instant('admin.common.deleteText', { name: m.name }),
      confirmText: this.translate.instant('common.delete'),
      danger: true,
    });
    if (!ok) return;
    this.api.deleteMessage(m.id).subscribe(() => {
      this.viewOpen.set(false);
      this.toast.success(this.translate.instant('admin.common.deleted', { entity: this.translate.instant('admin.entities.message') }));
      this.load();
    });
  }
}
