import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LanguageService } from '../../core/services/language.service';
import { IconComponent } from '../../shared/components/icon.component';

@Component({
  selector: 'app-language-switcher',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <button type="button" (click)="language.toggle()"
            class="inline-flex items-center gap-1.5 rounded-md border border-ink-700 px-3 py-1.5 text-sm font-semibold text-ink-100 transition hover:border-brand-500 hover:text-brand-400"
            [attr.aria-label]="language.lang() === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'">
      <app-icon name="globe" [size]="16" />
      <span>{{ language.lang() === 'ar' ? 'EN' : 'عربي' }}</span>
    </button>
  `,
})
export class LanguageSwitcherComponent {
  protected readonly language = inject(LanguageService);
}
