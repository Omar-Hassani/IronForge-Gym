import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-brand-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex items-center gap-2', dir: 'ltr' },
  template: `
    <span class="flex items-center justify-center rounded-lg bg-brand-500 text-white shadow-lg shadow-brand-500/30"
          [style.width.px]="size()" [style.height.px]="size()">
      <svg [attr.width]="size() * 0.6" [attr.height]="size() * 0.6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
        <path d="m6.5 6.5 11 11"/><path d="m21 21-1-1"/><path d="m3 3 1 1"/><path d="m18 22 4-4"/><path d="m2 6 4-4"/><path d="m3 10 7-7"/><path d="m14 21 7-7"/>
      </svg>
    </span>
    <span class="font-[Oswald] text-2xl font-bold uppercase leading-none tracking-wider text-white">
      Iron<span class="text-brand-500">Forge</span>
    </span>
  `,
})
export class BrandLogoComponent {
  readonly size = input(38);
}
