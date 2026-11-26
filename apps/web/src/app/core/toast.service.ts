import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: number;
  kind: ToastKind;
  title: string;
  detail?: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  private readonly _toasts = signal<ToastMessage[]>([]);
  readonly toasts = this._toasts.asReadonly();

  show(kind: ToastKind, title: string, detail?: string, durationMs = 5000): void {
    const id = this.nextId++;
    this._toasts.update((list) => [...list, { id, kind, title, detail }]);
    if (durationMs > 0) {
      setTimeout(() => this.dismiss(id), durationMs);
    }
  }

  success(title: string, detail?: string): void {
    this.show('success', title, detail, 4000);
  }

  error(title: string, detail?: string): void {
    this.show('error', title, detail, 7000);
  }

  warning(title: string, detail?: string): void {
    this.show('warning', title, detail, 6000);
  }

  info(title: string, detail?: string): void {
    this.show('info', title, detail, 4500);
  }

  dismiss(id: number): void {
    this._toasts.update((list) => list.filter((t) => t.id !== id));
  }
}
