import { Injectable, computed, signal } from '@angular/core';

export type AppLang = 'en' | 'el';

const LANG_KEY = 'aitisiflow_lang';

const DICTIONARY: Record<AppLang, Record<string, string>> = {
  en: {
    'nav.citizen': 'Citizen Portal',
    'nav.dypa': 'DYPA Review Queue',
    'nav.clinic': 'Clinic Triage Desk',
    'nav.studio': 'Template Studio',
    'nav.admin': 'Admin & Audit',
    'nav.signout': 'Switch Role / Sign Out',
    'nav.notifications': 'Notifications',
    'nav.noNotifications': 'No notifications yet.',
    'common.gdprExport': 'Export My Data (GDPR)',
  },
  el: {
    'nav.citizen': 'Πύλη Πολιτών',
    'nav.dypa': 'Ουρά Ελέγχου ΔΥΠΑ',
    'nav.clinic': 'Διαλογή Κλινικής',
    'nav.studio': 'Εργαστήριο Προτύπων',
    'nav.admin': 'Διαχείριση & Έλεγχος',
    'nav.signout': 'Αλλαγή Ρόλου / Έξοδος',
    'nav.notifications': 'Ειδοποιήσεις',
    'nav.noNotifications': 'Δεν υπάρχουν ειδοποιήσεις.',
    'common.gdprExport': 'Εξαγωγή Δεδομένων (GDPR)',
  },
};

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly _lang = signal<AppLang>(this.loadInitialLang());
  readonly lang = this._lang.asReadonly();
  readonly isGreek = computed(() => this._lang() === 'el');

  toggle(): void {
    const next: AppLang = this._lang() === 'en' ? 'el' : 'en';
    this._lang.set(next);
    localStorage.setItem(LANG_KEY, next);
  }

  t(key: string): string {
    return DICTIONARY[this._lang()][key] ?? DICTIONARY.en[key] ?? key;
  }

  private loadInitialLang(): AppLang {
    const stored = localStorage.getItem(LANG_KEY);
    return stored === 'el' ? 'el' : 'en';
  }
}
