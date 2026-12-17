import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { PagedResult } from '../../../core/models/api.models';
import { Trainer, TrainerDetail } from '../../../core/models/domain.models';
import { PublicApiService } from '../../../core/services/public-api.service';
import { SeoService } from '../../../core/services/seo.service';
import { IconComponent } from '../../../shared/components/icon.component';
import { EmptyStateComponent, ImgComponent, PageHeroComponent, PaginationComponent, SpinnerComponent } from '../../../shared/components/ui.components';
import { ImageUrlPipe, TimePipe } from '../../../shared/pipes/format.pipes';
import { TrainerCardComponent } from '../components/cards.components';

// ================================================================== List

@Component({
  selector: 'app-trainers-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, IconComponent, PageHeroComponent, SpinnerComponent, EmptyStateComponent, PaginationComponent, TrainerCardComponent],
  template: `
    <app-page-hero [title]="'trainers.title' | translate" [subtitle]="'trainers.subtitle' | translate" [eyebrow]="'nav.trainers' | translate"
                   image="https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=1920&q=60" />

    <section class="container-page py-16">
      <div class="relative mb-10 max-w-md">
        <app-icon name="search" [size]="18" class="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-500" />
        <input type="search" class="form-control ps-10" [placeholder]="'trainers.search' | translate"
               (input)="search$.next($any($event.target).value)" [attr.aria-label]="'trainers.search' | translate" />
      </div>

      @if (loading()) {
        <app-spinner />
      } @else if (!result()?.items?.length) {
        <app-empty-state icon="users" [title]="'trainers.empty' | translate" />
      } @else {
        <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          @for (t of result()!.items; track t.id) { <app-trainer-card [trainer]="t" /> }
        </div>
        <app-pagination [page]="page()" [totalPages]="result()!.totalPages" (pageChange)="page.set($event); load()" />
      }
    </section>
  `,
})
export class TrainersPage {
  private readonly api = inject(PublicApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly search$ = new Subject<string>();
  protected readonly searchTerm = signal('');
  protected readonly page = signal(1);
  protected readonly loading = signal(true);
  protected readonly result = signal<PagedResult<Trainer> | null>(null);

  constructor() {
    this.search$.pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed()).subscribe((term) => {
      this.searchTerm.set(term);
      this.page.set(1);
      this.load();
    });
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getTrainers({ search: this.searchTerm(), pageNumber: this.page(), pageSize: 12 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (r) => { this.result.set(r); this.loading.set(false); }, error: () => this.loading.set(false) });
  }
}

// ================================================================== Details

@Component({
  selector: 'app-trainer-details-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, SpinnerComponent, EmptyStateComponent, ImgComponent, ImageUrlPipe, TimePipe],
  template: `
    @if (loading()) {
      <div class="pt-40"><app-spinner /></div>
    } @else if (trainer(); as t) {
      <section class="pt-28 pb-20">
        <div class="container-page">
          <a routerLink="/trainers" class="mb-8 inline-flex items-center gap-2 text-sm text-ink-400 hover:text-brand-400">
            <app-icon name="arrow-left" [size]="16" [flip]="true" />{{ 'trainers.back' | translate }}
          </a>
          <div class="grid gap-12 lg:grid-cols-[400px_1fr]">
            <div>
              <div class="overflow-hidden rounded-2xl border border-ink-700">
                <app-img [src]="t.photoUrl | imageUrl" [alt]="t.fullName" imgClass="aspect-[3/4] w-full object-cover" />
              </div>
              <div class="mt-4 flex justify-center gap-2">
                @for (s of socials(t); track s.icon) {
                  <a [href]="s.url" target="_blank" rel="noopener" [attr.aria-label]="s.icon"
                     class="flex h-11 w-11 items-center justify-center rounded-md border border-ink-700 text-ink-300 transition hover:border-brand-500 hover:bg-brand-500 hover:text-white">
                    <app-icon [name]="s.icon" [size]="18" />
                  </a>
                }
              </div>
            </div>

            <div>
              <p class="eyebrow">{{ t.specialty }}</p>
              <h1 class="mt-2 text-5xl font-bold uppercase text-white">{{ t.fullName }}</h1>
              <div class="mt-6 inline-flex items-center gap-3 rounded-xl border border-brand-500/40 bg-brand-500/10 px-5 py-3">
                <app-icon name="award" [size]="28" class="text-brand-400" />
                <div>
                  <p class="font-display text-2xl font-bold text-white">{{ t.yearsOfExperience }}+</p>
                  <p class="text-xs uppercase text-ink-300">{{ 'trainers.yearsExperience' | translate }}</p>
                </div>
              </div>
              <h2 class="mt-10 text-2xl font-bold uppercase text-white">{{ 'trainers.about' | translate }}</h2>
              <p class="mt-3 whitespace-pre-line text-lg leading-8 text-ink-300">{{ t.bio }}</p>

              <h2 class="mt-10 text-2xl font-bold uppercase text-white">{{ 'trainers.classes' | translate }}</h2>
              @if (t.classes.length) {
                <div class="mt-4 grid gap-3 sm:grid-cols-2">
                  @for (c of t.classes; track c.id) {
                    <div class="card flex items-center gap-4 p-4">
                      <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-500/15 text-brand-400"><app-icon name="calendar" /></span>
                      <div>
                        <p class="font-bold text-white">{{ c.title }}</p>
                        <p class="text-sm text-ink-400">{{ 'days.' + c.dayOfWeek | translate }} · {{ c.startTime | time }} · {{ c.durationMinutes }} {{ 'common.minutes' | translate }}</p>
                      </div>
                    </div>
                  }
                </div>
              } @else {
                <p class="mt-3 text-ink-400">{{ 'trainers.noClasses' | translate }}</p>
              }
              <div class="mt-10 flex flex-wrap gap-3">
                <a routerLink="/plans" class="btn-primary">{{ 'trainers.trainWith' | translate: { name: t.firstName } }}</a>
                <a routerLink="/schedule" class="btn-outline">{{ 'nav.schedule' | translate }}</a>
              </div>
            </div>
          </div>
        </div>
      </section>
    } @else {
      <div class="container-page pt-40 pb-20">
        <app-empty-state icon="user" [title]="'trainers.notFound' | translate">
          <a routerLink="/trainers" class="btn-primary">{{ 'trainers.back' | translate }}</a>
        </app-empty-state>
      </div>
    }
  `,
})
export class TrainerDetailsPage implements OnInit {
  private readonly api = inject(PublicApiService);
  private readonly seo = inject(SeoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly id = input.required<string>();
  protected readonly loading = signal(true);
  protected readonly trainer = signal<TrainerDetail | null>(null);

  ngOnInit(): void {
    this.api.getTrainer(+this.id()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (t) => {
        this.trainer.set(t);
        this.loading.set(false);
        this.seo.set({ title: `${t.fullName} – ${t.specialty}`, description: t.bio, image: t.photoUrl });
      },
      error: () => this.loading.set(false),
    });
  }

  socials(t: Trainer): { icon: string; url: string }[] {
    return [
      { icon: 'instagram', url: t.instagramUrl },
      { icon: 'facebook', url: t.facebookUrl },
      { icon: 'twitter', url: t.twitterUrl },
      { icon: 'youtube', url: t.youtubeUrl },
    ].filter((s): s is { icon: string; url: string } => !!s.url);
  }
}
