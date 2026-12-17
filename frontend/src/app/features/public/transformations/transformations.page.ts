import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { PagedResult } from '../../../core/models/api.models';
import { Transformation } from '../../../core/models/domain.models';
import { PublicApiService } from '../../../core/services/public-api.service';
import { IconComponent } from '../../../shared/components/icon.component';
import { BeforeAfterComponent, EmptyStateComponent, PageHeroComponent, PaginationComponent, SpinnerComponent } from '../../../shared/components/ui.components';
import { ImageUrlPipe } from '../../../shared/pipes/format.pipes';

@Component({
  selector: 'app-transformations-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, PageHeroComponent, SpinnerComponent, EmptyStateComponent, PaginationComponent, BeforeAfterComponent, ImageUrlPipe],
  template: `
    <app-page-hero [title]="'transformations.title' | translate" [subtitle]="'transformations.subtitle' | translate" [eyebrow]="'nav.transformations' | translate"
                   image="https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=1920&q=60" />

    <section class="container-page py-16">
      <p class="mb-10 flex items-center justify-center gap-2 text-center text-sm text-ink-400">
        <app-icon name="info" [size]="16" class="text-brand-500" />{{ 'transformations.hint' | translate }}
      </p>

      @if (loading()) {
        <app-spinner />
      } @else if (!result()?.items?.length) {
        <app-empty-state icon="trophy" [title]="'transformations.empty' | translate" />
      } @else {
        <div class="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
          @for (t of result()!.items; track t.id) {
            <article>
              <app-before-after [before]="t.beforeImageUrl | imageUrl" [after]="t.afterImageUrl | imageUrl" [alt]="t.title" />
              <div class="mt-4">
                <div class="flex items-center justify-between gap-2">
                  <h2 class="text-xl font-bold text-white">{{ t.title }}</h2>
                  <span class="badge-brand shrink-0">{{ 'transformations.inWeeks' | translate: { count: t.durationWeeks } }}</span>
                </div>
                @if (t.description) { <p class="mt-2 text-sm leading-6 text-ink-400">{{ t.description }}</p> }
              </div>
            </article>
          }
        </div>
        <app-pagination [page]="page()" [totalPages]="result()!.totalPages" (pageChange)="page.set($event); load()" />
      }

      <div class="mt-20 text-center">
        <h2 class="text-3xl font-bold uppercase text-white">{{ 'transformations.yourTurn' | translate }}</h2>
        <a routerLink="/plans" class="btn-primary btn-lg mt-6">{{ 'home.hero.cta' | translate }}</a>
      </div>
    </section>
  `,
})
export class TransformationsPage {
  private readonly api = inject(PublicApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly page = signal(1);
  protected readonly loading = signal(true);
  protected readonly result = signal<PagedResult<Transformation> | null>(null);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getTransformations({ pageNumber: this.page(), pageSize: 9 }).pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (r) => { this.result.set(r); this.loading.set(false); }, error: () => this.loading.set(false) });
  }
}
