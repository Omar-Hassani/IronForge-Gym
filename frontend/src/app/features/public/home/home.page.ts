import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { SITE } from '../../../core/config/site.config';
import { BlogPostListItem, MembershipPlan, Testimonial, Trainer, TrainingProgram, Transformation } from '../../../core/models/domain.models';
import { PublicApiService } from '../../../core/services/public-api.service';
import { IconComponent } from '../../../shared/components/icon.component';
import { BeforeAfterComponent, ImgComponent, RevealComponent, SectionHeadingComponent, SpinnerComponent } from '../../../shared/components/ui.components';
import { ImageUrlPipe, LocalDatePipe } from '../../../shared/pipes/format.pipes';
import { PlanCardComponent, ProgramCardComponent, TestimonialCardComponent, TrainerCardComponent } from '../components/cards.components';

@Component({
  selector: 'app-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, TranslatePipe, IconComponent, SectionHeadingComponent, SpinnerComponent, RevealComponent, BeforeAfterComponent,
    ImgComponent, ImageUrlPipe, LocalDatePipe, ProgramCardComponent, TrainerCardComponent, PlanCardComponent, TestimonialCardComponent,
  ],
  template: `
    <!-- ============================================================ HERO -->
    <section class="relative flex min-h-[100svh] items-center overflow-hidden">
      <div class="absolute inset-0 scale-105 bg-cover bg-center" [style.background-image]="'url(' + site.heroImage + ')'"></div>
      <div class="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/85 to-ink-950/30 rtl:bg-gradient-to-l"></div>
      <div class="absolute inset-0 bg-gradient-to-t from-ink-950 via-transparent to-transparent"></div>
      <div class="absolute -bottom-32 -start-32 h-96 w-96 rounded-full bg-brand-500/25 blur-[120px]"></div>

      <div class="container-page relative z-10 pt-28 pb-20">
        <div class="max-w-3xl">
          <p class="eyebrow mb-5 flex animate-fade-up items-center gap-3"><span class="h-0.5 w-10 bg-brand-500"></span>{{ 'home.hero.eyebrow' | translate }}</p>
          <h1 class="animate-fade-up text-5xl font-bold uppercase leading-[1.05] text-white [animation-delay:100ms] sm:text-6xl lg:text-8xl">
            {{ 'home.hero.title1' | translate }}<br />
            <span class="text-gradient">{{ 'home.hero.title2' | translate }}</span>
          </h1>
          <p class="mt-6 max-w-xl animate-fade-up text-lg leading-8 text-ink-300 [animation-delay:200ms] sm:text-xl">{{ 'home.hero.subtitle' | translate }}</p>
          <div class="mt-10 flex animate-fade-up flex-wrap gap-4 [animation-delay:300ms]">
            <a routerLink="/plans" class="btn-primary btn-lg">{{ 'home.hero.cta' | translate }}<app-icon name="arrow-right" [size]="18" [flip]="true" /></a>
            <a routerLink="/programs" class="btn-outline btn-lg">{{ 'home.hero.secondary' | translate }}</a>
          </div>
        </div>

        <div class="mt-16 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
          @for (s of stats; track s.key) {
            <div class="animate-fade-up rounded-xl border border-ink-700/70 bg-ink-900/60 p-4 backdrop-blur [animation-delay:400ms]">
              <p class="font-display text-3xl font-bold text-white sm:text-4xl">{{ s.value }}</p>
              <p class="mt-1 text-xs font-semibold uppercase text-ink-400">{{ s.key | translate }}</p>
            </div>
          }
        </div>
      </div>
    </section>

    <!-- ============================================================ ABOUT -->
    <section class="py-24">
      <div class="container-page grid items-center gap-14 lg:grid-cols-2">
        <app-reveal>
          <div class="relative">
            <div class="absolute -inset-4 rounded-2xl border-2 border-brand-500/30 rtl:-scale-x-100"></div>
            <img [src]="site.aboutImage" alt="" class="relative aspect-[4/5] w-full rounded-2xl object-cover" loading="lazy" />
            <div class="absolute -bottom-6 -end-4 rounded-xl bg-brand-500 p-6 text-white shadow-2xl sm:-end-8">
              <p class="font-display text-5xl font-bold">10+</p>
              <p class="text-sm font-semibold uppercase">{{ 'home.about.years' | translate }}</p>
            </div>
          </div>
        </app-reveal>
        <app-reveal>
          <p class="eyebrow mb-3">{{ 'home.about.eyebrow' | translate }}</p>
          <h2 class="text-4xl font-bold uppercase text-white sm:text-5xl">{{ 'home.about.title' | translate }} <span class="text-gradient">{{ 'home.about.highlight' | translate }}</span></h2>
          <p class="mt-6 text-lg leading-8 text-ink-300">{{ 'home.about.text' | translate }}</p>
          <div class="mt-8 grid gap-5 sm:grid-cols-2">
            @for (f of features; track f.key) {
              <div class="flex gap-4">
                <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-500/15 text-brand-400"><app-icon [name]="f.icon" [size]="24" /></span>
                <div>
                  <h3 class="font-bold text-white">{{ 'home.features.' + f.key + '.title' | translate }}</h3>
                  <p class="mt-1 text-sm text-ink-400">{{ 'home.features.' + f.key + '.text' | translate }}</p>
                </div>
              </div>
            }
          </div>
          <a routerLink="/trainers" class="btn-primary mt-10">{{ 'home.about.cta' | translate }}<app-icon name="arrow-right" [size]="16" [flip]="true" /></a>
        </app-reveal>
      </div>
    </section>

    <!-- ============================================================ PROGRAMS -->
    <section class="border-y border-ink-800 bg-ink-900/50 py-24">
      <div class="container-page">
        <app-section-heading [eyebrow]="'home.programs.eyebrow' | translate" [title]="'home.programs.title' | translate"
                             [highlight]="'home.programs.highlight' | translate" [subtitle]="'home.programs.subtitle' | translate" />
        @if (programs() === null) { <app-spinner /> } @else {
          <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            @for (p of programs(); track p.id) { <app-reveal><app-program-card [program]="p" /></app-reveal> }
          </div>
        }
        <div class="mt-12 text-center"><a routerLink="/programs" class="btn-outline">{{ 'common.viewAll' | translate }}</a></div>
      </div>
    </section>

    <!-- ============================================================ TRAINERS -->
    <section class="py-24">
      <div class="container-page">
        <app-section-heading [eyebrow]="'home.trainers.eyebrow' | translate" [title]="'home.trainers.title' | translate"
                             [highlight]="'home.trainers.highlight' | translate" [subtitle]="'home.trainers.subtitle' | translate" />
        @if (trainers() === null) { <app-spinner /> } @else {
          <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            @for (t of trainers(); track t.id) { <app-reveal><app-trainer-card [trainer]="t" /></app-reveal> }
          </div>
        }
        <div class="mt-12 text-center"><a routerLink="/trainers" class="btn-outline">{{ 'common.viewAll' | translate }}</a></div>
      </div>
    </section>

    <!-- ============================================================ CTA BANNER -->
    <section class="relative overflow-hidden py-24">
      <div class="absolute inset-0 bg-cover bg-fixed bg-center" [style.background-image]="'url(' + site.ctaImage + ')'"></div>
      <div class="absolute inset-0 bg-gradient-to-r from-brand-700/95 to-ink-950/90 rtl:bg-gradient-to-l"></div>
      <div class="container-page relative flex flex-col items-center justify-between gap-8 text-center lg:flex-row lg:text-start">
        <div>
          <h2 class="text-4xl font-bold uppercase text-white sm:text-5xl">{{ 'home.cta.title' | translate }}</h2>
          <p class="mt-3 max-w-2xl text-lg text-white/80">{{ 'home.cta.text' | translate }}</p>
        </div>
        <a routerLink="/auth/register" class="btn btn-lg shrink-0 bg-white text-brand-600 hover:bg-ink-100">{{ 'home.cta.button' | translate }}</a>
      </div>
    </section>

    <!-- ============================================================ PLANS -->
    <section class="py-24">
      <div class="container-page">
        <app-section-heading [eyebrow]="'home.plans.eyebrow' | translate" [title]="'home.plans.title' | translate"
                             [highlight]="'home.plans.highlight' | translate" [subtitle]="'home.plans.subtitle' | translate" />
        @if (plans() === null) { <app-spinner /> } @else {
          <div class="grid items-stretch gap-8 md:grid-cols-2 lg:grid-cols-4">
            @for (p of plans(); track p.id) { <app-plan-card [plan]="p" /> }
          </div>
        }
      </div>
    </section>

    <!-- ============================================================ TRANSFORMATIONS -->
    <section class="border-y border-ink-800 bg-ink-900/50 py-24">
      <div class="container-page">
        <app-section-heading [eyebrow]="'home.transformations.eyebrow' | translate" [title]="'home.transformations.title' | translate"
                             [highlight]="'home.transformations.highlight' | translate" [subtitle]="'home.transformations.subtitle' | translate" />
        @if (transformations() === null) { <app-spinner /> } @else {
          <div class="grid gap-8 md:grid-cols-3">
            @for (t of transformations(); track t.id) {
              <app-reveal>
                <app-before-after [before]="t.beforeImageUrl | imageUrl" [after]="t.afterImageUrl | imageUrl" [alt]="t.title" />
                <h3 class="mt-4 text-xl font-bold text-white">{{ t.title }}</h3>
                <p class="text-sm text-brand-400">{{ 'transformations.inWeeks' | translate: { count: t.durationWeeks } }}</p>
              </app-reveal>
            }
          </div>
        }
        <div class="mt-12 text-center"><a routerLink="/transformations" class="btn-outline">{{ 'common.viewAll' | translate }}</a></div>
      </div>
    </section>

    <!-- ============================================================ TESTIMONIALS -->
    <section class="py-24">
      <div class="container-page">
        <app-section-heading [eyebrow]="'home.testimonials.eyebrow' | translate" [title]="'home.testimonials.title' | translate"
                             [highlight]="'home.testimonials.highlight' | translate" />
        @if (testimonials() === null) { <app-spinner /> } @else {
          <div class="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            @for (t of testimonials(); track t.id) { <app-reveal class="h-full"><app-testimonial-card [testimonial]="t" /></app-reveal> }
          </div>
        }
      </div>
    </section>

    <!-- ============================================================ BLOG -->
    @if (posts()?.length) {
      <section class="border-t border-ink-800 py-24">
        <div class="container-page">
          <app-section-heading [eyebrow]="'home.blog.eyebrow' | translate" [title]="'home.blog.title' | translate" [highlight]="'home.blog.highlight' | translate" />
          <div class="grid gap-6 md:grid-cols-3">
            @for (p of posts(); track p.id) {
              <a [routerLink]="['/blog', p.slug]" class="card-hover group overflow-hidden">
                <div class="aspect-video overflow-hidden">
                  <app-img [src]="p.coverImageUrl | imageUrl" [alt]="p.title" imgClass="h-full w-full object-cover transition duration-700 group-hover:scale-110" />
                </div>
                <div class="p-5">
                  <p class="text-xs font-semibold text-brand-400">{{ p.publishedDate | localDate: 'long' }}</p>
                  <h3 class="mt-2 text-lg font-bold text-white group-hover:text-brand-400">{{ p.title }}</h3>
                  <p class="mt-2 line-clamp-2 text-sm text-ink-400">{{ p.summary }}</p>
                </div>
              </a>
            }
          </div>
        </div>
      </section>
    }
  `,
})
export class HomePage {
  private readonly api = inject(PublicApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly site = SITE;

  protected readonly programs = signal<TrainingProgram[] | null>(null);
  protected readonly trainers = signal<Trainer[] | null>(null);
  protected readonly plans = signal<MembershipPlan[] | null>(null);
  protected readonly transformations = signal<Transformation[] | null>(null);
  protected readonly testimonials = signal<Testimonial[] | null>(null);
  protected readonly posts = signal<BlogPostListItem[] | null>(null);

  protected readonly stats = [
    { value: '10+', key: 'home.stats.years' },
    { value: '1,200+', key: 'home.stats.members' },
    { value: '15', key: 'home.stats.trainers' },
    { value: '40+', key: 'home.stats.classes' },
  ];

  protected readonly features = [
    { key: 'coaches', icon: 'award' },
    { key: 'equipment', icon: 'dumbbell' },
    { key: 'nutrition', icon: 'apple' },
    { key: 'tracking', icon: 'trending-up' },
  ];

  constructor() {
    const done = <T>() => takeUntilDestroyed<T>(this.destroyRef);
    this.api.getPrograms({ pageSize: 4 }).pipe(done()).subscribe({ next: (r) => this.programs.set(r.items), error: () => this.programs.set([]) });
    this.api.getTrainers({ pageSize: 4 }).pipe(done()).subscribe({ next: (r) => this.trainers.set(r.items), error: () => this.trainers.set([]) });
    this.api.getPlans().pipe(done()).subscribe({ next: (r) => this.plans.set(r), error: () => this.plans.set([]) });
    this.api.getTransformations({ featuredOnly: true, pageSize: 3 }).pipe(done())
      .subscribe({ next: (r) => this.transformations.set(r.items), error: () => this.transformations.set([]) });
    this.api.getTestimonials().pipe(done()).subscribe({ next: (r) => this.testimonials.set(r.slice(0, 4)), error: () => this.testimonials.set([]) });
    this.api.getBlogPosts({ pageSize: 3 }).pipe(done()).subscribe({ next: (r) => this.posts.set(r.items), error: () => this.posts.set([]) });
  }
}
