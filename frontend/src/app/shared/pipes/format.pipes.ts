import { Pipe, PipeTransform, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { LanguageService } from '../../core/services/language.service';

/** Resolves API-relative upload paths (/uploads/...) to absolute URLs; external URLs pass through. */
@Pipe({ name: 'imageUrl' })
export class ImageUrlPipe implements PipeTransform {
  transform(url: string | null | undefined, fallback = ''): string {
    if (!url) return fallback;
    return url.startsWith('/uploads/') ? `${environment.assetsUrl}${url}` : url;
  }
}

/** Base class: impure pipes that re-format when the language changes, with a tiny memo cache. */
abstract class LocalizedPipe<TIn, TArg = undefined> implements PipeTransform {
  protected readonly language = inject(LanguageService);
  private lastKey = '';
  private lastValue = '';

  transform(value: TIn | null | undefined, arg?: TArg): string {
    if (value === null || value === undefined || (value as unknown) === '') return '';
    const key = `${this.language.locale()}|${String(value)}|${String(arg ?? '')}`;
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.lastValue = this.format(value, this.language.locale(), arg);
    }
    return this.lastValue;
  }

  protected abstract format(value: TIn, locale: string, arg?: TArg): string;
}

/**
 * Currency amount, e.g. 129.99 -> "$129.99". Prices use the English number format in both languages
 * (Arabic locales render "US$ ١٢٩" / "$US 129", which reads poorly next to Latin digits).
 */
@Pipe({ name: 'money', pure: false })
export class MoneyPipe extends LocalizedPipe<number, number> {
  protected format(value: number, _locale: string, fractionDigits?: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: environment.currency,
      currencyDisplay: 'narrowSymbol',
      maximumFractionDigits: fractionDigits ?? 2,
      minimumFractionDigits: fractionDigits ?? 0,
    }).format(value);
  }
}

/** Locale number formatting. */
@Pipe({ name: 'num', pure: false })
export class NumberPipe extends LocalizedPipe<number, number> {
  protected format(value: number, locale: string, maxFraction?: number): string {
    return new Intl.NumberFormat(locale, { maximumFractionDigits: maxFraction ?? 1 }).format(value);
  }
}

export type DateStyle = 'short' | 'medium' | 'long' | 'full' | 'weekday' | 'month';

/** Date (ISO date or date-time string) in the current locale. */
@Pipe({ name: 'localDate', pure: false })
export class LocalDatePipe extends LocalizedPipe<string | Date, DateStyle> {
  protected format(value: string | Date, locale: string, style: DateStyle = 'medium'): string {
    // Date-only strings ("2026-11-07") are parsed as local dates to avoid timezone shifts.
    const date = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
      ? new Date(+value.slice(0, 4), +value.slice(5, 7) - 1, +value.slice(8, 10))
      : new Date(value);
    if (isNaN(date.getTime())) return '';

    const options: Intl.DateTimeFormatOptions =
      style === 'weekday' ? { weekday: 'long', day: 'numeric', month: 'short' }
      : style === 'month' ? { month: 'short', year: 'numeric' }
      : { dateStyle: style };
    return new Intl.DateTimeFormat(locale, options).format(date);
  }
}

/** "18:30:00" -> "6:30 PM" / "٦:٣٠ م". */
@Pipe({ name: 'time', pure: false })
export class TimePipe extends LocalizedPipe<string> {
  protected format(value: string, locale: string): string {
    const [h, m] = value.split(':').map(Number);
    const d = new Date(2000, 0, 1, h || 0, m || 0);
    return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(d);
  }
}

/** Relative time for timestamps, e.g. "3 days ago". */
@Pipe({ name: 'timeAgo', pure: false })
export class TimeAgoPipe extends LocalizedPipe<string> {
  protected format(value: string, locale: string): string {
    const diff = (new Date(value).getTime() - Date.now()) / 1000;
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    const units: [Intl.RelativeTimeFormatUnit, number][] = [
      ['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60],
    ];
    for (const [unit, secs] of units) {
      if (Math.abs(diff) >= secs) return rtf.format(Math.round(diff / secs), unit);
    }
    return rtf.format(Math.round(diff), 'second');
  }
}

export const FORMAT_PIPES = [ImageUrlPipe, MoneyPipe, NumberPipe, LocalDatePipe, TimePipe, TimeAgoPipe] as const;
