import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PageHeroComponent } from '../../../shared/components/ui.components';
import { ScheduleBoardComponent } from './schedule-board.component';

@Component({
  selector: 'app-schedule-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, PageHeroComponent, ScheduleBoardComponent],
  template: `
    <app-page-hero [title]="'schedule.title' | translate" [subtitle]="'schedule.subtitle' | translate" [eyebrow]="'nav.schedule' | translate"
                   image="https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1920&q=60" />
    <section class="container-page py-16"><app-schedule-board /></section>
  `,
})
export class SchedulePage {}
