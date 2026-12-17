import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { SITE } from '../../core/config/site.config';
import { LanguageService } from '../../core/services/language.service';
import { IconComponent } from '../../shared/components/icon.component';
import { SiteFooterComponent } from './site-footer.component';
import { SiteHeaderComponent } from './site-header.component';

@Component({
  selector: 'app-public-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, SiteHeaderComponent, SiteFooterComponent, IconComponent, TranslatePipe],
  template: `
    <a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[200] focus:rounded focus:bg-brand-500 focus:px-4 focus:py-2 focus:text-white">
      {{ 'common.skipToContent' | translate }}
    </a>
    <app-site-header />
    <main id="main" class="min-h-[70vh]"><router-outlet /></main>
    <app-site-footer />

    <a [href]="whatsappUrl()" target="_blank" rel="noopener" [attr.aria-label]="'contact.whatsapp' | translate"
       class="group fixed bottom-5 start-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl shadow-black/40 transition hover:scale-110">
      <span class="absolute inset-0 animate-ping rounded-full bg-[#25D366] opacity-30"></span>
      <app-icon name="whatsapp" [size]="30" class="relative" />
    </a>
  `,
})
export class PublicLayoutComponent {
  private readonly language = inject(LanguageService);
  protected readonly whatsappUrl = computed(() => {
    const text = this.language.lang() === 'ar' ? 'مرحباً، أريد الاستفسار عن الاشتراك في الجيم' : "Hi! I'd like to know more about joining the gym.";
    return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
  });
}
