import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ChartConfiguration, ChartData } from 'chart.js';
import { BaseChartDirective } from 'ng2-charts';
import { ProgressEntry } from '../../core/models/domain.models';
import { LanguageService } from '../../core/services/language.service';

const BRAND = '#e11d2e';
const COLORS = { chest: '#e11d2e', arms: '#ff6a00', waist: '#38bdf8', thighs: '#a78bfa' } as const;

/** Line charts for weight, body fat and body measurements (requires provideCharts in the route). */
@Component({
  selector: 'app-progress-charts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BaseChartDirective, TranslatePipe],
  template: `
    <div class="grid gap-6 xl:grid-cols-2">
      <div class="card p-5">
        <h3 class="mb-4 font-bold text-white">{{ 'progress.weightChart' | translate }}</h3>
        <div class="h-64"><canvas baseChart type="line" [data]="weightData()" [options]="options()"></canvas></div>
      </div>
      <div class="card p-5">
        <h3 class="mb-4 font-bold text-white">{{ 'progress.bodyFatChart' | translate }}</h3>
        <div class="h-64"><canvas baseChart type="line" [data]="fatData()" [options]="options()"></canvas></div>
      </div>
      <div class="card p-5 xl:col-span-2">
        <h3 class="mb-4 font-bold text-white">{{ 'progress.measurementsChart' | translate }}</h3>
        <div class="h-72"><canvas baseChart type="line" [data]="measureData()" [options]="legendOptions()"></canvas></div>
      </div>
    </div>
  `,
})
export class ProgressChartsComponent {
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);

  readonly entries = input.required<ProgressEntry[]>();

  private readonly labels = computed(() => {
    const fmt = new Intl.DateTimeFormat(this.language.locale(), { day: 'numeric', month: 'short' });
    return this.entries().map((e) => fmt.format(new Date(e.date + 'T00:00:00')));
  });

  /** Re-translates dataset labels when the language changes. */
  private t(key: string): string {
    this.language.lang();
    return this.translate.instant(key);
  }

  protected readonly weightData = computed<ChartData<'line'>>(() => ({
    labels: this.labels(),
    datasets: [{
      label: this.t('progress.weight') + ' (kg)',
      data: this.entries().map((e) => e.weightKg),
      borderColor: BRAND,
      backgroundColor: 'rgba(225, 29, 46, 0.15)',
      fill: true,
      tension: 0.35,
      pointBackgroundColor: BRAND,
      pointRadius: 4,
    }],
  }));

  protected readonly fatData = computed<ChartData<'line'>>(() => ({
    labels: this.labels(),
    datasets: [{
      label: this.t('progress.bodyFat') + ' (%)',
      data: this.entries().map((e) => e.bodyFatPercentage),
      borderColor: '#ff6a00',
      backgroundColor: 'rgba(255, 106, 0, 0.12)',
      fill: true,
      tension: 0.35,
      spanGaps: true,
      pointBackgroundColor: '#ff6a00',
      pointRadius: 4,
    }],
  }));

  protected readonly measureData = computed<ChartData<'line'>>(() => ({
    labels: this.labels(),
    datasets: (Object.keys(COLORS) as (keyof typeof COLORS)[]).map((k) => ({
      label: this.t('progress.' + k) + ' (cm)',
      data: this.entries().map((e) => e[`${k}Cm` as const]),
      borderColor: COLORS[k],
      backgroundColor: COLORS[k],
      tension: 0.35,
      spanGaps: true,
      pointRadius: 3,
    })),
  }));

  private readonly baseOptions = computed<ChartConfiguration<'line'>['options']>(() => ({
    locale: this.language.locale(),
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false, rtl: this.language.isRtl(), labels: { color: '#b3b3b3', usePointStyle: true, boxWidth: 8 } },
      tooltip: { rtl: this.language.isRtl(), backgroundColor: '#161616', borderColor: '#333', borderWidth: 1, titleColor: '#fff', bodyColor: '#ddd', padding: 10 },
    },
    scales: {
      x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#8a8a8a' } },
      y: { grid: { color: 'rgba(255,255,255,0.06)' }, ticks: { color: '#8a8a8a' } },
    },
  }));

  protected readonly options = this.baseOptions;
  protected readonly legendOptions = computed<ChartConfiguration<'line'>['options']>(() => {
    const base = this.baseOptions()!;
    return { ...base, plugins: { ...base.plugins, legend: { ...base.plugins!.legend, display: true, position: 'bottom' } } };
  });
}
