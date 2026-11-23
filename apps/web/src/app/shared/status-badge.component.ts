import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { ApplicationStatus, TriagePriority } from '@aitisiflow/shared';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span [class]="badgeClasses()">
      {{ label() }}
    </span>
  `,
})
export class StatusBadgeComponent {
  readonly status = input<ApplicationStatus | TriagePriority | string>('');

  label(): string {
    return this.status().replace(/_/g, ' ');
  }

  badgeClasses(): string {
    const base = 'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ';
    switch (this.status()) {
      case 'DRAFT':
        return base + 'bg-slate-100 text-slate-700 ring-slate-500/20';
      case 'SUBMITTED':
        return base + 'bg-blue-50 text-blue-700 ring-blue-600/20';
      case 'UNDER_REVIEW':
      case 'PRIORITY':
        return base + 'bg-amber-50 text-amber-800 ring-amber-600/20';
      case 'NEEDS_CORRECTION':
        return base + 'bg-orange-50 text-orange-800 ring-orange-600/20';
      case 'APPROVED':
      case 'CHECKED_IN':
      case 'ROUTINE':
        return base + 'bg-emerald-50 text-emerald-700 ring-emerald-600/20';
      case 'REJECTED':
      case 'URGENT':
        return base + 'bg-rose-50 text-rose-700 ring-rose-600/20';
      default:
        return base + 'bg-slate-100 text-slate-600 ring-slate-500/20';
    }
  }
}
