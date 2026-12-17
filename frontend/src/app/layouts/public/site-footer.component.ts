import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { SITE } from '../../core/config/site.config';
import { LanguageService } from '../../core/services/language.service';
import { IconComponent } from '../../shared/components/icon.component';
import { BrandLogoComponent } from './brand-logo.component';
import { PUBLIC_NAV } from './site-header.component';

@Component({
  selector: 'app-site-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, IconComponent, BrandLogoComponent],
  template: `
    <footer class="relative border-t border-ink-800 bg-ink-900">
      <div class="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-500 to-transparent"></div>
      <div class="container-page grid gap-10 py-16 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <app-brand-logo />
          <p class="mt-4 text-sm leading-7 text-ink-400">{{ 'footer.about' | translate }}</p>
          <div class="mt-5 flex gap-2">
            @for (s of socials; track s.icon) {
              <a [href]="s.url" target="_blank" rel="noopener" [attr.aria-label]="s.icon"
                 class="flex h-10 w-10 items-center justify-center rounded-md border border-ink-700 text-ink-300 transition hover:border-brand-500 hover:bg-brand-500 hover:text-white">
                <app-icon [name]="s.icon" [size]="18" />
              </a>
            }
          </div>
        </div>

        <div>
          <h3 class="mb-4 text-lg font-bold uppercase text-white">{{ 'footer.quickLinks' | translate }}</h3>
          <ul class="space-y-2.5 text-sm">
            @for (item of nav; track item.path) {
              <li><a [routerLink]="item.path" class="text-ink-400 hover:text-brand-400">{{ item.key | translate }}</a></li>
            }
          </ul>
        </div>

        <div>
          <h3 class="mb-4 text-lg font-bold uppercase text-white">{{ 'footer.contact' | translate }}</h3>
          <ul class="space-y-3 text-sm text-ink-400">
            <li class="flex gap-3"><app-icon name="map-pin" [size]="18" class="mt-0.5 text-brand-500" />{{ language.pick(site.address) }}</li>
            <li class="flex gap-3"><app-icon name="phone" [size]="18" class="text-brand-500" /><a [href]="'tel:' + site.phone" dir="ltr" class="hover:text-white">{{ site.phone }}</a></li>
            <li class="flex gap-3"><app-icon name="mail" [size]="18" class="text-brand-500" /><a [href]="'mailto:' + site.email" class="hover:text-white">{{ site.email }}</a></li>
            <li class="flex gap-3"><app-icon name="clock" [size]="18" class="text-brand-500" />{{ language.pick(site.hours) }}</li>
          </ul>
        </div>

        <div>
          <h3 class="mb-4 text-lg font-bold uppercase text-white">{{ 'footer.startToday' | translate }}</h3>
          <p class="text-sm leading-7 text-ink-400">{{ 'footer.startTodayText' | translate }}</p>
          <a routerLink="/plans" class="btn-primary mt-5">{{ 'home.hero.cta' | translate }}<app-icon name="arrow-right" [size]="16" [flip]="true" /></a>
        </div>
      </div>
      <div class="border-t border-ink-800">
        <div class="container-page flex flex-col items-center justify-between gap-2 py-5 text-xs text-ink-500 sm:flex-row">
          <p>© {{ year }} {{ site.name }}. {{ 'footer.rights' | translate }}</p>
          <p>{{ 'footer.tagline' | translate }}</p>
        </div>
      </div>
    </footer>
  `,
})
export class SiteFooterComponent {
  protected readonly language = inject(LanguageService);
  protected readonly site = SITE;
  protected readonly nav = PUBLIC_NAV;
  protected readonly year = new Date().getFullYear();
  protected readonly socials = [
    { icon: 'instagram', url: SITE.social.instagram },
    { icon: 'facebook', url: SITE.social.facebook },
    { icon: 'youtube', url: SITE.social.youtube },
  ];
}
