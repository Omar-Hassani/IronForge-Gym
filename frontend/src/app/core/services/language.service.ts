import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { AppLanguage, LANGUAGES } from '../config/site.config';

const STORAGE_KEY = 'gym.lang';

/** Current UI language, document direction (RTL/LTR) and persistence. */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly translate = inject(TranslateService);
  private readonly document = inject(DOCUMENT);

  private readonly _lang = signal<AppLanguage>(this.initialLanguage());
  readonly lang = this._lang.asReadonly();
  readonly isRtl = computed(() => this._lang() === 'ar');
  readonly dir = computed(() => (this.isRtl() ? 'rtl' : 'ltr'));
  /** BCP-47 locale for Intl formatters (Arabic with Western digits, consistent with the rest of the UI). */
  readonly locale = computed(() => (this._lang() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US'));

  /** Called once at startup (APP_INITIALIZER) so the first render is already translated. */
  init(): Promise<unknown> {
    this.applyToDocument(this._lang());
    return firstValueFrom(this.translate.use(this._lang()));
  }

  async setLanguage(lang: AppLanguage): Promise<void> {
    if (lang === this._lang()) return;
    await firstValueFrom(this.translate.use(lang));
    this._lang.set(lang);
    this.applyToDocument(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* storage unavailable */
    }
  }

  toggle(): Promise<void> {
    return this.setLanguage(this._lang() === 'ar' ? 'en' : 'ar');
  }

  /** Picks a localized value from an {en, ar} object. */
  pick<T>(value: { en: T; ar: T }): T {
    return value[this._lang()];
  }

  private applyToDocument(lang: AppLanguage): void {
    const html = this.document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }

  /** Priority: ?lang= in the URL (shareable links), saved preference, browser language, Arabic. */
  private initialLanguage(): AppLanguage {
    const fromUrl = new URLSearchParams(location.search).get('lang') as AppLanguage | null;
    if (fromUrl && LANGUAGES.includes(fromUrl)) {
      try { localStorage.setItem(STORAGE_KEY, fromUrl); } catch { /* ignore */ }
      return fromUrl;
    }
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as AppLanguage | null;
      if (saved && LANGUAGES.includes(saved)) return saved;
    } catch {
      /* ignore */
    }
    const browser = (navigator.language || 'ar').slice(0, 2);
    return browser === 'en' ? 'en' : 'ar';
  }
}
