import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { BrandLogoComponent } from '../../layouts/public/brand-logo.component';

/** Split-screen frame shared by the login / register / password pages. */
@Component({
  selector: 'app-auth-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe, BrandLogoComponent],
  template: `
    <section class="grid min-h-screen lg:grid-cols-2">
      <div class="relative hidden overflow-hidden lg:block">
        <img [src]="image()" alt="" class="absolute inset-0 h-full w-full object-cover" />
        <div class="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/60 to-brand-700/30"></div>
        <div class="absolute inset-x-0 bottom-0 p-12">
          <p class="font-display text-5xl font-bold uppercase leading-tight text-white">{{ 'auth.quote' | translate }}</p>
          <p class="mt-4 max-w-md text-lg text-ink-300">{{ 'auth.quoteText' | translate }}</p>
        </div>
      </div>

      <div class="flex items-center justify-center px-4 pt-28 pb-16 sm:px-8 lg:pt-16">
        <div class="w-full max-w-md animate-fade-up">
          <a routerLink="/" class="mb-10 inline-block lg:hidden"><app-brand-logo /></a>
          <h1 class="text-4xl font-bold uppercase text-white">{{ title() }}</h1>
          @if (subtitle()) { <p class="mt-2 text-ink-400">{{ subtitle() }}</p> }
          <div class="mt-8"><ng-content /></div>
        </div>
      </div>
    </section>
  `,
})
export class AuthShellComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
  readonly image = input('https://images.unsplash.com/photo-1605296867304-46d5465a13f1?auto=format&fit=crop&w=1200&q=70');
}
