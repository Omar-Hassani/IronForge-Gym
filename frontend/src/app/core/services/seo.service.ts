import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { SITE } from '../config/site.config';

export interface SeoData {
  title: string;
  description?: string;
  image?: string | null;
}

/** Sets document title + description / Open Graph meta tags. */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);

  set({ title, description, image }: SeoData): void {
    const fullTitle = title ? `${title} | ${SITE.name}` : SITE.name;
    this.title.setTitle(fullTitle);
    this.meta.updateTag({ property: 'og:title', content: fullTitle });
    if (description) {
      const text = description.length > 160 ? description.slice(0, 157) + '…' : description;
      this.meta.updateTag({ name: 'description', content: text });
      this.meta.updateTag({ property: 'og:description', content: text });
    }
    if (image) this.meta.updateTag({ property: 'og:image', content: image });
    this.meta.updateTag({ property: 'og:url', content: location.href });
  }
}

/**
 * Route-driven SEO: routes declare `data: { seo: { title: 'seo.home.title', description: 'seo.home.description' } }`
 * (translation keys). Titles are re-applied when the language changes.
 */
@Injectable({ providedIn: 'root' })
export class TranslatedTitleStrategy extends TitleStrategy {
  private readonly translate = inject(TranslateService);
  private readonly seo = inject(SeoService);
  private lastSnapshot: RouterStateSnapshot | null = null;

  constructor() {
    super();
    this.translate.onLangChange.subscribe(() => {
      if (this.lastSnapshot) this.updateTitle(this.lastSnapshot);
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.lastSnapshot = snapshot;
    const seo = this.deepestSeo(snapshot.root);
    if (!seo) return; // pages without static SEO data (e.g. details pages) set it themselves
    this.seo.set({
      title: this.translate.instant(seo.title),
      description: seo.description ? this.translate.instant(seo.description) : undefined,
    });
  }

  private deepestSeo(route: ActivatedRouteSnapshot): { title: string; description?: string } | null {
    let found: { title: string; description?: string } | null = null;
    let current: ActivatedRouteSnapshot | null = route;
    while (current) {
      if (current.data?.['seo']) found = current.data['seo'];
      current = current.firstChild;
    }
    return found;
  }
}
