import { ChangeDetectionStrategy, Component, HostListener, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../core/services/auth.service';
import { LanguageService } from '../../core/services/language.service';
import { IconComponent } from '../../shared/components/icon.component';
import { BrandLogoComponent } from './brand-logo.component';
import { LanguageSwitcherComponent } from './language-switcher.component';

export const PUBLIC_NAV = [
  { path: '/', key: 'nav.home', exact: true },
  { path: '/programs', key: 'nav.programs' },
  { path: '/trainers', key: 'nav.trainers' },
  { path: '/plans', key: 'nav.plans' },
  { path: '/schedule', key: 'nav.schedule' },
  { path: '/transformations', key: 'nav.transformations' },
  { path: '/blog', key: 'nav.blog' },
  { path: '/contact', key: 'nav.contact' },
];

@Component({
  selector: 'app-site-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, TranslatePipe, IconComponent, BrandLogoComponent, LanguageSwitcherComponent],
  template: `
    <header class="fixed inset-x-0 top-0 z-50 transition-all duration-300"
            [class]="solid() ? 'border-b border-ink-800 bg-ink-950/90 py-3 shadow-lg backdrop-blur-md' : 'bg-transparent py-5'">
      <div class="container-page flex items-center justify-between gap-4">
        <a routerLink="/" class="shrink-0" [attr.aria-label]="'nav.home' | translate"><app-brand-logo /></a>

        <nav class="hidden items-center gap-1 xl:flex" [attr.aria-label]="'nav.main' | translate">
          @for (item of nav; track item.path) {
            <a [routerLink]="item.path" routerLinkActive="!text-white after:!scale-x-100" [routerLinkActiveOptions]="{ exact: !!item.exact }"
               class="relative px-3 py-2 text-sm font-semibold text-ink-300 transition hover:text-white after:absolute after:inset-x-3 after:-bottom-0.5 after:h-0.5 after:origin-center after:scale-x-0 after:bg-brand-500 after:transition-transform">
              {{ item.key | translate }}
            </a>
          }
        </nav>

        <div class="hidden items-center gap-2 xl:flex">
          <app-language-switcher />
          @if (auth.isAuthenticated()) {
            <a [routerLink]="auth.homeUrl()" class="btn-outline btn-sm"><app-icon name="dashboard" [size]="16" />{{ 'nav.dashboard' | translate }}</a>
            <button type="button" class="btn-ghost btn-sm" (click)="auth.logout()" [attr.aria-label]="'nav.logout' | translate">
              <app-icon name="log-out" [size]="16" [flip]="true" />
            </button>
          } @else {
            <a routerLink="/auth/login" class="btn-ghost btn-sm">{{ 'nav.login' | translate }}</a>
            <a routerLink="/auth/register" class="btn-primary btn-sm">{{ 'nav.join' | translate }}</a>
          }
        </div>

        <button type="button" class="rounded-md p-2 text-white hover:bg-ink-800 xl:hidden" (click)="open.set(!open())"
                [attr.aria-expanded]="open()" [attr.aria-label]="'nav.menu' | translate">
          <app-icon [name]="open() ? 'x' : 'menu'" [size]="26" />
        </button>
      </div>

      @if (open()) {
        <div class="xl:hidden">
          <div class="container-page mt-3 animate-fade-up">
            <div class="card space-y-1 p-3 shadow-2xl">
              @for (item of nav; track item.path) {
                <a [routerLink]="item.path" routerLinkActive="bg-brand-500/10 !text-brand-400" [routerLinkActiveOptions]="{ exact: !!item.exact }"
                   class="block rounded-md px-4 py-3 font-semibold text-ink-100 hover:bg-ink-800">{{ item.key | translate }}</a>
              }
              <div class="flex flex-wrap items-center gap-2 border-t border-ink-700 px-2 pt-3">
                <app-language-switcher />
                @if (auth.isAuthenticated()) {
                  <a [routerLink]="auth.homeUrl()" class="btn-primary btn-sm flex-1">{{ 'nav.dashboard' | translate }}</a>
                  <button type="button" class="btn-outline btn-sm" (click)="auth.logout()">{{ 'nav.logout' | translate }}</button>
                } @else {
                  <a routerLink="/auth/login" class="btn-outline btn-sm flex-1">{{ 'nav.login' | translate }}</a>
                  <a routerLink="/auth/register" class="btn-primary btn-sm flex-1">{{ 'nav.join' | translate }}</a>
                }
              </div>
            </div>
          </div>
        </div>
      }
    </header>
  `,
})
export class SiteHeaderComponent {
  protected readonly auth = inject(AuthService);
  protected readonly language = inject(LanguageService);
  protected readonly nav = PUBLIC_NAV;
  protected readonly open = signal(false);
  private readonly scrolled = signal(false);
  protected readonly solid = computed(() => this.scrolled() || this.open());

  constructor() {
    inject(Router).events.pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.open.set(false));
  }

  @HostListener('window:scroll')
  onScroll(): void {
    this.scrolled.set(window.scrollY > 40);
  }
}
