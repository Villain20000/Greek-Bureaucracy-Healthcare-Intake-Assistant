import { TestBed } from '@angular/core/testing';
import { I18nService } from './i18n.service';
import { ToastService } from './toast.service';

describe('I18nService & ToastService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('toggles between EN and EL and persists preference', () => {
    const i18n = TestBed.inject(I18nService);
    expect(i18n.lang()).toBe('en');
    expect(i18n.t('nav.citizen')).toBe('Citizen Portal');

    i18n.toggle();
    expect(i18n.lang()).toBe('el');
    expect(i18n.isGreek()).toBeTrue();
    expect(i18n.t('nav.citizen')).toBe('Πύλη Πολιτών');
    expect(localStorage.getItem('aitisiflow_lang')).toBe('el');
  });

  it('adds and dismisses toast messages', () => {
    const toast = TestBed.inject(ToastService);
    toast.success('Saved', 'Draft updated');
    expect(toast.toasts().length).toBe(1);
    const id = toast.toasts()[0].id;
    toast.dismiss(id);
    expect(toast.toasts().length).toBe(0);
  });
});
