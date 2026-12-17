import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-not-found-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslatePipe],
  template: `
    <section class="container-page flex min-h-[80vh] flex-col items-center justify-center pt-24 text-center">
      <p class="font-display text-[9rem] font-bold leading-none text-gradient sm:text-[12rem]">404</p>
      <h1 class="mt-2 text-3xl font-bold uppercase text-white">{{ 'notFound.title' | translate }}</h1>
      <p class="mt-3 max-w-md text-ink-400">{{ 'notFound.text' | translate }}</p>
      <a routerLink="/" class="btn-primary mt-8">{{ 'notFound.back' | translate }}</a>
    </section>
  `,
})
export class NotFoundPage {}
