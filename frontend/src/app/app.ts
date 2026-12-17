import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ConfirmDialogComponent, ProgressBarComponent, ToastContainerComponent } from './shared/components/ui.components';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, ProgressBarComponent, ToastContainerComponent, ConfirmDialogComponent],
  template: `
    <app-progress-bar />
    <router-outlet />
    <app-toast-container />
    <app-confirm-dialog />
  `,
})
export class App {}
