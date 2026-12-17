import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { filter, map } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { IconComponent } from '../../shared/components/icon.component';
import { ImageUrlPipe } from '../../shared/pipes/format.pipes';
import { BrandLogoComponent } from '../public/brand-logo.component';
import { LanguageSwitcherComponent } from '../public/language-switcher.component';

export interface DashboardNavItem {
  path: string;
  key: string;
  icon: string;
  exact?: boolean;
}

/**
 * Shell for the member / trainer / admin areas: collapsible sidebar (drawer on mobile) + top bar.
 * The nav items and area title come from the route's `data` ({ nav, areaKey }).
 */
@Component({
  selector: 'app-dashboard-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TranslatePipe, IconComponent, BrandLogoComponent, LanguageSwitcherComponent, ImageUrlPipe],
  template: `
    <div class="min-h-screen bg-ink-950">
      <!-- Sidebar -->
      <aside class="fixed inset-y-0 start-0 z-40 flex w-64 flex-col border-e border-ink-800 bg-ink-900 transition-transform duration-300 lg:!translate-x-0"
             [class]="open() ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full'">
        <div class="flex h-16 items-center justify-between border-b border-ink-800 px-5">
          <a routerLink="/"><app-brand-logo [size]="32" /></a>
          <button type="button" class="text-ink-400 hover:text-white lg:hidden" (click)="open.set(false)" [attr.aria-label]="'common.close' | translate">
            <app-icon name="x" />
          </button>
        </div>
        <p class="px-5 pt-5 pb-2 text-xs font-bold uppercase tracking-wider text-ink-500">{{ areaKey() | translate }}</p>
        <nav class="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          @for (item of nav(); track item.path) {
            <a [routerLink]="item.path" routerLinkActive="!bg-brand-500/15 !text-brand-400 before:!opacity-100" [routerLinkActiveOptions]="{ exact: !!item.exact }"
               class="relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-300 transition hover:bg-ink-800 hover:text-white
                      before:absolute before:inset-y-2 before:start-0 before:w-1 before:rounded-full before:bg-brand-500 before:opacity-0">
              <app-icon [name]="item.icon" [size]="19" />
              {{ item.key | translate }}
            </a>
          }
        </nav>
        <div class="border-t border-ink-800 p-3">
          <a routerLink="/" class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-400 hover:bg-ink-800 hover:text-white">
            <app-icon name="globe" [size]="19" />{{ 'dashboard.nav.website' | translate }}
          </a>
          <button type="button" (click)="auth.logout()" class="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-400 hover:bg-red-500/10 hover:text-red-400">
            <app-icon name="log-out" [size]="19" [flip]="true" />{{ 'nav.logout' | translate }}
          </button>
        </div>
      </aside>

      @if (open()) {
        <div class="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden" (click)="open.set(false)"></div>
      }

      <!-- Main -->
      <div class="lg:ps-64">
        <header class="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-ink-800 bg-ink-950/90 px-4 backdrop-blur sm:px-6">
          <button type="button" class="rounded-md p-2 text-white hover:bg-ink-800 lg:hidden" (click)="open.set(true)" [attr.aria-label]="'nav.menu' | translate">
            <app-icon name="menu" />
          </button>
          <div class="hidden text-sm text-ink-400 lg:block">{{ 'dashboard.hello' | translate: { name: auth.user()?.firstName } }}</div>
          <div class="flex items-center gap-3">
            <app-language-switcher />
            <a [routerLink]="profileLink()" class="flex items-center gap-2 rounded-full border border-ink-700 py-1 ps-1 pe-3 hover:border-brand-500">
              @if (auth.user()?.profileImageUrl) {
                <img [src]="auth.user()!.profileImageUrl | imageUrl" alt="" class="h-8 w-8 rounded-full object-cover" />
              } @else {
                <span class="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-ember-500 text-sm font-bold text-white">{{ initials() }}</span>
              }
              <span class="hidden text-sm font-semibold text-white sm:inline">{{ auth.user()?.fullName }}</span>
            </a>
          </div>
        </header>
        <main class="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
})
export class DashboardLayoutComponent {
  protected readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  protected readonly open = signal(false);

  private readonly data = toSignal(this.route.data, { initialValue: this.route.snapshot.data });
  protected readonly nav = computed<DashboardNavItem[]>(() => this.data()['nav'] ?? []);
  protected readonly areaKey = computed<string>(() => this.data()['areaKey'] ?? '');
  protected readonly profileLink = computed(() => this.data()['profilePath'] ?? '.');
  protected readonly initials = computed(() => {
    const u = this.auth.user();
    return u ? (u.firstName.charAt(0) + u.lastName.charAt(0)).toUpperCase() : '';
  });

  constructor() {
    inject(Router).events.pipe(filter((e) => e instanceof NavigationEnd), map(() => false), takeUntilDestroyed())
      .subscribe((v) => this.open.set(v));
  }
}
