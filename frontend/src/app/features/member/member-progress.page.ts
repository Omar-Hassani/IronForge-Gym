import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { getErrorMessage } from '../../core/http/interceptors';
import { ProgressEntry, ProgressOverview } from '../../core/models/domain.models';
import { MemberApiService, ProgressEntryPayload } from '../../core/services/dashboard-api.services';
import { ConfirmService, ToastService } from '../../core/services/ui.services';
import { applyServerErrors, validateForm } from '../../core/utils/form.utils';
import { DashHeaderComponent, ImageUploadComponent, ModalComponent, StatCardComponent } from '../../shared/components/dashboard.components';
import { IconComponent } from '../../shared/components/icon.component';
import { ProgressChartsComponent } from '../../shared/components/progress-charts.component';
import { EmptyStateComponent, FieldErrorComponent, SpinnerComponent } from '../../shared/components/ui.components';
import { ImageUrlPipe, LocalDatePipe, NumberPipe } from '../../shared/pipes/format.pipes';

const today = () => new Date().toISOString().slice(0, 10);

@Component({
  selector: 'app-member-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, TranslatePipe, IconComponent, DashHeaderComponent, StatCardComponent, ModalComponent, ImageUploadComponent,
    ProgressChartsComponent, SpinnerComponent, EmptyStateComponent, FieldErrorComponent, LocalDatePipe, NumberPipe, ImageUrlPipe],
  template: `
    <app-dash-header [title]="'member.nav.progress' | translate" [subtitle]="'member.progress.subtitle' | translate">
      <button type="button" class="btn-primary" (click)="openForm()"><app-icon name="plus" [size]="16" />{{ 'member.progress.add' | translate }}</button>
    </app-dash-header>

    @if (overview() === null) {
      <app-spinner />
    } @else if (!overview()!.entries.length) {
      <app-empty-state icon="trending-up" [title]="'member.progress.empty' | translate" [message]="'member.progress.emptyText' | translate">
        <button type="button" class="btn-primary" (click)="openForm()">{{ 'member.progress.add' | translate }}</button>
      </app-empty-state>
    } @else {
      <div class="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <app-stat-card [label]="'member.progress.startWeight' | translate" icon="flame" [value]="kg(overview()!.startWeight)" />
        <app-stat-card [label]="'member.overview.currentWeight' | translate" icon="activity" accent="sky" [value]="kg(overview()!.currentWeight)" />
        <app-stat-card [label]="'member.progress.change' | translate" icon="trending-up" accent="emerald" [value]="signed(overview()!.weightChange, 'kg')" />
        <app-stat-card [label]="'member.progress.fatChange' | translate" icon="target" accent="amber" [value]="signed(overview()!.bodyFatChange, '%')" />
      </div>

      <app-progress-charts [entries]="overview()!.entries" />

      <section class="card mt-6 overflow-hidden">
        <h2 class="border-b border-ink-700 px-6 py-4 text-xl font-bold text-white">{{ 'member.progress.history' | translate }}</h2>
        <div class="overflow-x-auto">
          <table class="w-full whitespace-nowrap text-sm">
            <thead class="bg-ink-850 text-xs uppercase text-ink-400">
              <tr>
                <th class="px-4 py-3 text-start">{{ 'progress.date' | translate }}</th>
                <th class="px-4 py-3 text-start">{{ 'progress.weight' | translate }}</th>
                <th class="px-4 py-3 text-start">{{ 'progress.bodyFat' | translate }}</th>
                <th class="px-4 py-3 text-start">{{ 'progress.chest' | translate }}</th>
                <th class="px-4 py-3 text-start">{{ 'progress.arms' | translate }}</th>
                <th class="px-4 py-3 text-start">{{ 'progress.waist' | translate }}</th>
                <th class="px-4 py-3 text-start">{{ 'progress.thighs' | translate }}</th>
                <th class="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ink-800">
              @for (e of reversed(); track e.id) {
                <tr class="hover:bg-ink-850/50">
                  <td class="px-4 py-3 font-semibold text-white">
                    <span class="flex items-center gap-2">
                      @if (e.photoUrl) { <a [href]="e.photoUrl | imageUrl" target="_blank" rel="noopener"><img [src]="e.photoUrl | imageUrl" alt="" class="h-8 w-8 rounded object-cover" /></a> }
                      {{ e.date | localDate }}
                    </span>
                  </td>
                  <td class="px-4 py-3 text-ink-100">{{ e.weightKg | num }} kg</td>
                  <td class="px-4 py-3 text-ink-300">{{ e.bodyFatPercentage != null ? (e.bodyFatPercentage | num) + '%' : '—' }}</td>
                  <td class="px-4 py-3 text-ink-300">{{ e.chestCm ?? '—' }}</td>
                  <td class="px-4 py-3 text-ink-300">{{ e.armsCm ?? '—' }}</td>
                  <td class="px-4 py-3 text-ink-300">{{ e.waistCm ?? '—' }}</td>
                  <td class="px-4 py-3 text-ink-300">{{ e.thighsCm ?? '—' }}</td>
                  <td class="px-4 py-3 text-end">
                    <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-ink-800 hover:text-white" (click)="openForm(e)" [attr.aria-label]="'common.edit' | translate"><app-icon name="pencil" [size]="16" /></button>
                    <button type="button" class="rounded p-1.5 text-ink-400 hover:bg-red-500/10 hover:text-red-400" (click)="remove(e)" [attr.aria-label]="'common.delete' | translate"><app-icon name="trash" [size]="16" /></button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    <app-modal [(open)]="formOpen" [title]="(editing() ? 'member.progress.edit' : 'member.progress.add') | translate" size="lg">
      <form [formGroup]="form" (ngSubmit)="save()" class="grid gap-4 sm:grid-cols-2" novalidate>
        <div>
          <label class="form-label" for="p-date">{{ 'progress.date' | translate }} *</label>
          <input id="p-date" type="date" class="form-control" formControlName="date" [max]="maxDate" />
          <app-field-error [control]="form.controls.date" />
        </div>
        <div>
          <label class="form-label" for="p-weight">{{ 'progress.weight' | translate }} (kg) *</label>
          <input id="p-weight" type="number" step="0.1" class="form-control" formControlName="weightKg" />
          <app-field-error [control]="form.controls.weightKg" />
        </div>
        <div>
          <label class="form-label" for="p-fat">{{ 'progress.bodyFat' | translate }} (%)</label>
          <input id="p-fat" type="number" step="0.1" class="form-control" formControlName="bodyFatPercentage" />
          <app-field-error [control]="form.controls.bodyFatPercentage" />
        </div>
        <div>
          <label class="form-label" for="p-chest">{{ 'progress.chest' | translate }} (cm)</label>
          <input id="p-chest" type="number" step="0.1" class="form-control" formControlName="chestCm" />
          <app-field-error [control]="form.controls.chestCm" />
        </div>
        <div>
          <label class="form-label" for="p-arms">{{ 'progress.arms' | translate }} (cm)</label>
          <input id="p-arms" type="number" step="0.1" class="form-control" formControlName="armsCm" />
          <app-field-error [control]="form.controls.armsCm" />
        </div>
        <div>
          <label class="form-label" for="p-waist">{{ 'progress.waist' | translate }} (cm)</label>
          <input id="p-waist" type="number" step="0.1" class="form-control" formControlName="waistCm" />
          <app-field-error [control]="form.controls.waistCm" />
        </div>
        <div>
          <label class="form-label" for="p-thighs">{{ 'progress.thighs' | translate }} (cm)</label>
          <input id="p-thighs" type="number" step="0.1" class="form-control" formControlName="thighsCm" />
          <app-field-error [control]="form.controls.thighsCm" />
        </div>
        <div class="sm:col-span-2">
          <label class="form-label">{{ 'progress.photo' | translate }}</label>
          <app-image-upload folder="progress" [(url)]="photoUrl" />
        </div>
        <div class="sm:col-span-2">
          <label class="form-label" for="p-notes">{{ 'progress.notes' | translate }}</label>
          <textarea id="p-notes" rows="2" class="form-control" formControlName="notes"></textarea>
        </div>
        @if (error()) { <p class="rounded-md bg-red-500/10 p-3 text-sm text-red-400 sm:col-span-2">{{ error() }}</p> }
        <div class="flex justify-end gap-3 sm:col-span-2">
          <button type="button" class="btn-ghost" (click)="formOpen.set(false)">{{ 'common.cancel' | translate }}</button>
          <button type="submit" class="btn-primary" [disabled]="saving()">{{ 'common.save' | translate }}</button>
        </div>
      </form>
    </app-modal>
  `,
})
export class MemberProgressPage {
  private readonly api = inject(MemberApiService);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly overview = signal<ProgressOverview | null>(null);
  protected readonly reversed = computed(() => [...(this.overview()?.entries ?? [])].reverse());
  protected readonly formOpen = signal(false);
  protected readonly editing = signal<ProgressEntry | null>(null);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly photoUrl = signal<string | null>(null);
  protected readonly maxDate = today();

  private readonly measure = [Validators.min(10), Validators.max(250)];
  protected readonly form = inject(FormBuilder).group({
    date: [today(), Validators.required],
    weightKg: [null as number | null, [Validators.required, Validators.min(20), Validators.max(400)]],
    bodyFatPercentage: [null as number | null, [Validators.min(2), Validators.max(70)]],
    chestCm: [null as number | null, this.measure],
    armsCm: [null as number | null, this.measure],
    waistCm: [null as number | null, this.measure],
    thighsCm: [null as number | null, this.measure],
    notes: ['' as string | null, Validators.maxLength(1000)],
  });

  constructor() {
    this.load();
  }

  kg(v: number | null): string {
    return v == null ? '—' : `${v} kg`;
  }

  signed(v: number | null, unit: string): string {
    if (v == null) return '—';
    return `${v > 0 ? '+' : ''}${(+v).toFixed(1)} ${unit}`;
  }

  openForm(entry?: ProgressEntry): void {
    this.error.set(null);
    this.editing.set(entry ?? null);
    this.form.reset({
      date: entry?.date ?? today(),
      weightKg: entry?.weightKg ?? this.overview()?.currentWeight ?? null,
      bodyFatPercentage: entry?.bodyFatPercentage ?? null,
      chestCm: entry?.chestCm ?? null,
      armsCm: entry?.armsCm ?? null,
      waistCm: entry?.waistCm ?? null,
      thighsCm: entry?.thighsCm ?? null,
      notes: entry?.notes ?? '',
    });
    this.photoUrl.set(entry?.photoUrl ?? null);
    this.formOpen.set(true);
  }

  save(): void {
    this.error.set(null);
    if (!validateForm(this.form)) return;
    const v = this.form.getRawValue();
    const body: ProgressEntryPayload = { ...v, date: v.date!, weightKg: v.weightKg!, photoUrl: this.photoUrl(), notes: v.notes || null };
    const editing = this.editing();
    const request = editing ? this.api.updateProgress(editing.id, body) : this.api.addProgress(body);
    this.saving.set(true);
    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.toast.successKey(editing ? 'member.progress.updated' : 'member.progress.added');
        this.load();
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(applyServerErrors(this.form, err) ?? getErrorMessage(err, this.translate));
      },
    });
  }

  async remove(entry: ProgressEntry): Promise<void> {
    const ok = await this.confirm.confirm({
      title: this.translate.instant('member.progress.deleteTitle'),
      message: this.translate.instant('member.progress.deleteText'),
      danger: true,
      confirmText: this.translate.instant('common.delete'),
    });
    if (!ok) return;
    this.api.deleteProgress(entry.id).subscribe(() => {
      this.toast.successKey('member.progress.deleted');
      this.load();
    });
  }

  private load(): void {
    this.api.getProgress().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((o) => this.overview.set(o));
  }
}
