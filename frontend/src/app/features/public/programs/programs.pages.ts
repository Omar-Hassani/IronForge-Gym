import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { PagedResult } from '../../../core/models/api.models';
import { PROGRAM_GOALS, PROGRAM_LEVELS, ProgramGoal, ProgramLevel, TrainingProgram } from '../../../core/models/domain.models';
import { PublicApiService } from '../../../core/services/public-api.service';
import { SeoService } from '../../../core/services/seo.service';
import { IconComponent } from '../../../shared/components/icon.component';
import { EmptyStateComponent, ImgComponent, PageHeroComponent, PaginationComponent, SpinnerComponent } from '../../../shared/components/ui.components';
import { ImageUrlPipe } from '../../../shared/pipes/format.pipes';
import { ProgramCardComponent } from '../components/cards.components';

// ================================================================== List

@Component({
  selector: 'app-programs-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, PageHeroComponent, SpinnerComponent, EmptyStateComponent, PaginationComponent, ProgramCardComponent],
  template: `
    <app-page-hero [title]="'programs.title' | translate" [subtitle]="'programs.subtitle' | translate" [eyebrow]="'nav.programs' | translate"
                   image="https://images.unsplash.com/photo-1599058917212-d750089bc07e?auto=format&fit=crop&w=1920&q=60" />

    <section class="container-page py-16">
      <div class="mb-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex flex-wrap gap-2" role="tablist">
          <button type="button" role="tab" class="rounded-full px-5 py-2 text-sm font-bold transition"
                  [class]="goal() === null ? 'bg-brand-500 text-white' : 'bg-ink-800 text-ink-300 hover:text-white'"
                  [attr.aria-selected]="goal() === null" (click)="setGoal(null)">{{ 'common.all' | translate }}</button>
          @for (g of goals; track g) {
            <button type="button" role="tab" class="rounded-full px-5 py-2 text-sm font-bold transition"
                    [class]="goal() === g ? 'bg-brand-500 text-white' : 'bg-ink-800 text-ink-300 hover:text-white'"
                    [attr.aria-selected]="goal() === g" (click)="setGoal(g)">{{ 'enums.goal.' + g | translate }}</button>
          }
        </div>
        <select class="form-control lg:w-56" [value]="level() ?? ''" (change)="setLevel($any($event.target).value || null)"
                [attr.aria-label]="'programs.level' | translate">
          <option value="">{{ 'programs.allLevels' | translate }}</option>
          @for (l of levels; track l) { <option [value]="l">{{ 'enums.level.' + l | translate }}</option> }
        </select>
      </div>

      @if (loading()) {
        <app-spinner />
      } @else if (!result()?.items?.length) {
        <app-empty-state icon="dumbbell" [title]="'programs.empty' | translate" />
      } @else {
        <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          @for (p of result()!.items; track p.id) { <app-program-card [program]="p" /> }
        </div>
        <app-pagination [page]="page()" [totalPages]="result()!.totalPages" (pageChange)="setPage($event)" />
      }
    </section>
  `,
})
export class ProgramsPage {
  private readonly api = inject(PublicApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly goals = PROGRAM_GOALS;
  protected readonly levels = PROGRAM_LEVELS;

  protected readonly goal = signal<ProgramGoal | null>(null);
  protected readonly level = signal<ProgramLevel | null>(null);
  protected readonly page = signal(1);
  protected readonly loading = signal(true);
  protected readonly result = signal<PagedResult<TrainingProgram> | null>(null);

  constructor() {
    this.load();
  }

  setGoal(goal: ProgramGoal | null): void { this.goal.set(goal); this.page.set(1); this.load(); }
  setLevel(level: ProgramLevel | null): void { this.level.set(level); this.page.set(1); this.load(); }
  setPage(page: number): void { this.page.set(page); this.load(); window.scrollTo({ top: 300, behavior: 'smooth' }); }

  private load(): void {
    this.loading.set(true);
    this.api.getPrograms({ goal: this.goal(), level: this.level(), pageNumber: this.page(), pageSize: 9 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (r) => { this.result.set(r); this.loading.set(false); },
        error: () => this.loading.set(false),
      });
  }
}

// ================================================================== Details

@Component({
  selector: 'app-program-details-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, SpinnerComponent, EmptyStateComponent, ImgComponent, ImageUrlPipe],
  template: `
    @if (loading()) {
      <div class="pt-40"><app-spinner /></div>
    } @else if (program(); as p) {
      <section class="relative pt-28">
        <div class="container-page grid gap-12 py-12 lg:grid-cols-2">
          <div class="relative overflow-hidden rounded-2xl">
            <app-img [src]="p.imageUrl | imageUrl" [alt]="p.name" imgClass="aspect-[4/3] h-full w-full object-cover" />
          </div>
          <div>
            <a routerLink="/programs" class="mb-6 inline-flex items-center gap-2 text-sm text-ink-400 hover:text-brand-400">
              <app-icon name="arrow-left" [size]="16" [flip]="true" />{{ 'programs.back' | translate }}
            </a>
            <div class="flex flex-wrap gap-2">
              <span class="badge bg-brand-500 text-white">{{ 'enums.goal.' + p.goal | translate }}</span>
              <span class="badge-muted">{{ 'enums.level.' + p.level | translate }}</span>
            </div>
            <h1 class="mt-4 text-4xl font-bold uppercase text-white sm:text-5xl">{{ p.name }}</h1>
            <div class="mt-6 grid grid-cols-2 gap-4">
              <div class="card p-4">
                <app-icon name="calendar" class="text-brand-500" />
                <p class="mt-2 font-display text-3xl font-bold text-white">{{ p.durationWeeks }}</p>
                <p class="text-sm text-ink-400">{{ 'programs.weeks' | translate }}</p>
              </div>
              <div class="card p-4">
                <app-icon name="flame" class="text-brand-500" />
                <p class="mt-2 font-display text-3xl font-bold text-white">{{ p.sessionsPerWeek }}</p>
                <p class="text-sm text-ink-400">{{ 'programs.sessionsPerWeek' | translate }}</p>
              </div>
            </div>
            <p class="mt-8 whitespace-pre-line text-lg leading-8 text-ink-300">{{ p.description }}</p>
            <div class="mt-10 flex flex-wrap gap-3">
              <a routerLink="/plans" class="btn-primary">{{ 'programs.startNow' | translate }}</a>
              <a routerLink="/contact" class="btn-outline">{{ 'programs.askCoach' | translate }}</a>
            </div>
          </div>
        </div>
      </section>
    } @else {
      <div class="container-page pt-40 pb-20">
        <app-empty-state icon="dumbbell" [title]="'programs.notFound' | translate">
          <a routerLink="/programs" class="btn-primary">{{ 'programs.back' | translate }}</a>
        </app-empty-state>
      </div>
    }
  `,
})
export class ProgramDetailsPage {
  private readonly api = inject(PublicApiService);
  private readonly seo = inject(SeoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly id = input.required<string>();
  protected readonly loading = signal(true);
  protected readonly program = signal<TrainingProgram | null>(null);

  ngOnInit(): void {
    this.api.getProgram(+this.id()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (p) => {
        this.program.set(p);
        this.loading.set(false);
        this.seo.set({ title: p.name, description: p.description, image: p.imageUrl });
      },
      error: () => this.loading.set(false),
    });
  }
}
