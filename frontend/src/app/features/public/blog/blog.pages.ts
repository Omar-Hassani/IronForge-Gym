import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { PagedResult } from '../../../core/models/api.models';
import { BlogPost, BlogPostListItem } from '../../../core/models/domain.models';
import { PublicApiService } from '../../../core/services/public-api.service';
import { SeoService } from '../../../core/services/seo.service';
import { IconComponent } from '../../../shared/components/icon.component';
import { EmptyStateComponent, ImgComponent, PageHeroComponent, PaginationComponent, SpinnerComponent } from '../../../shared/components/ui.components';
import { ImageUrlPipe, LocalDatePipe } from '../../../shared/pipes/format.pipes';

// ================================================================== List

@Component({
  selector: 'app-blog-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, PageHeroComponent, SpinnerComponent, EmptyStateComponent, PaginationComponent, ImgComponent, ImageUrlPipe, LocalDatePipe],
  template: `
    <app-page-hero [title]="'blog.title' | translate" [subtitle]="'blog.subtitle' | translate" [eyebrow]="'nav.blog' | translate" />

    <section class="container-page py-16">
      <div class="relative mb-10 max-w-md">
        <app-icon name="search" [size]="18" class="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-500" />
        <input type="search" class="form-control ps-10" [placeholder]="'blog.search' | translate"
               (input)="search$.next($any($event.target).value)" [attr.aria-label]="'blog.search' | translate" />
      </div>

      @if (loading()) {
        <app-spinner />
      } @else if (!result()?.items?.length) {
        <app-empty-state icon="file-text" [title]="'blog.empty' | translate" />
      } @else {
        <div class="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          @for (p of result()!.items; track p.id; let first = $first) {
            <article class="card-hover group flex flex-col overflow-hidden" [class.lg:col-span-2]="first && page() === 1" [class.lg:flex-row]="first && page() === 1">
              <a [routerLink]="['/blog', p.slug]" class="block overflow-hidden" [class.lg:w-3/5]="first && page() === 1">
                <app-img [src]="p.coverImageUrl | imageUrl" [alt]="p.title" imgClass="aspect-video h-full w-full object-cover transition duration-700 group-hover:scale-105" />
              </a>
              <div class="flex flex-1 flex-col p-6">
                <p class="flex items-center gap-2 text-xs font-semibold text-brand-400">
                  <app-icon name="calendar" [size]="14" />{{ p.publishedDate | localDate: 'long' }}
                </p>
                <h2 class="mt-3 font-bold text-white group-hover:text-brand-400" [class]="first && page() === 1 ? 'text-2xl lg:text-3xl' : 'text-xl'">
                  <a [routerLink]="['/blog', p.slug]">{{ p.title }}</a>
                </h2>
                <p class="mt-3 line-clamp-3 flex-1 text-sm leading-6 text-ink-400">{{ p.summary }}</p>
                <a [routerLink]="['/blog', p.slug]" class="mt-5 inline-flex items-center gap-2 text-sm font-bold text-brand-400">
                  {{ 'blog.readMore' | translate }}<app-icon name="arrow-right" [size]="16" [flip]="true" />
                </a>
              </div>
            </article>
          }
        </div>
        <app-pagination [page]="page()" [totalPages]="result()!.totalPages" (pageChange)="page.set($event); load()" />
      }
    </section>
  `,
})
export class BlogPage {
  private readonly api = inject(PublicApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly search$ = new Subject<string>();
  private readonly term = signal('');
  protected readonly page = signal(1);
  protected readonly loading = signal(true);
  protected readonly result = signal<PagedResult<BlogPostListItem> | null>(null);

  constructor() {
    this.search$.pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed()).subscribe((t) => {
      this.term.set(t);
      this.page.set(1);
      this.load();
    });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getBlogPosts({ search: this.term(), pageNumber: this.page(), pageSize: 7 }).pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (r) => { this.result.set(r); this.loading.set(false); }, error: () => this.loading.set(false) });
  }
}

// ================================================================== Details

@Component({
  selector: 'app-blog-post-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, SpinnerComponent, EmptyStateComponent, ImgComponent, ImageUrlPipe, LocalDatePipe],
  template: `
    @if (loading()) {
      <div class="pt-40"><app-spinner /></div>
    } @else if (post(); as p) {
      <article class="pt-28 pb-20">
        <div class="container-page max-w-4xl">
          <a routerLink="/blog" class="mb-8 inline-flex items-center gap-2 text-sm text-ink-400 hover:text-brand-400">
            <app-icon name="arrow-left" [size]="16" [flip]="true" />{{ 'blog.back' | translate }}
          </a>
          <h1 class="text-4xl font-bold leading-tight text-white sm:text-5xl">{{ p.title }}</h1>
          <div class="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-400">
            <span class="flex items-center gap-1.5"><app-icon name="calendar" [size]="16" class="text-brand-500" />{{ p.publishedDate | localDate: 'long' }}</span>
            <span class="flex items-center gap-1.5"><app-icon name="clock" [size]="16" class="text-brand-500" />{{ 'blog.minRead' | translate: { count: p.readingMinutes } }}</span>
            @if (p.authorName) { <span class="flex items-center gap-1.5"><app-icon name="user" [size]="16" class="text-brand-500" />{{ p.authorName }}</span> }
          </div>
          @if (p.coverImageUrl) {
            <div class="mt-8 overflow-hidden rounded-2xl">
              <app-img [src]="p.coverImageUrl | imageUrl" [alt]="p.title" imgClass="aspect-video w-full object-cover" />
            </div>
          }
          @if (p.summary) { <p class="mt-10 border-s-4 border-brand-500 ps-5 text-xl leading-9 text-ink-100">{{ p.summary }}</p> }
          <!-- Content is admin-authored HTML; Angular's [innerHTML] sanitizer strips scripts/handlers. -->
          <div class="prose-gym mt-8 text-lg" [innerHTML]="p.content"></div>

          <div class="mt-16 rounded-2xl border border-ink-700 bg-ink-900 p-8 text-center">
            <h2 class="text-2xl font-bold uppercase text-white">{{ 'blog.ctaTitle' | translate }}</h2>
            <p class="mt-2 text-ink-400">{{ 'blog.ctaText' | translate }}</p>
            <a routerLink="/plans" class="btn-primary mt-5">{{ 'home.hero.cta' | translate }}</a>
          </div>
        </div>
      </article>
    } @else {
      <div class="container-page pt-40 pb-20">
        <app-empty-state icon="file-text" [title]="'blog.notFound' | translate">
          <a routerLink="/blog" class="btn-primary">{{ 'blog.back' | translate }}</a>
        </app-empty-state>
      </div>
    }
  `,
})
export class BlogPostPage implements OnInit {
  private readonly api = inject(PublicApiService);
  private readonly seo = inject(SeoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly slug = input.required<string>();
  protected readonly loading = signal(true);
  protected readonly post = signal<BlogPost | null>(null);

  ngOnInit(): void {
    this.api.getBlogPost(this.slug()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => {
        this.post.set(p);
        this.loading.set(false);
        this.seo.set({ title: p.title, description: p.summary ?? undefined, image: p.coverImageUrl });
      },
      error: () => this.loading.set(false),
    });
  }
}
