import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GreekIdInputComponent } from './greek-id-input.component';

describe('GreekIdInputComponent (CVA)', () => {
  let fixture: ComponentFixture<GreekIdInputComponent>;
  let component: GreekIdInputComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GreekIdInputComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(GreekIdInputComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('validates AFM digits and strips non-numeric characters', () => {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    input.value = '090-000-045';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(component.rawValue()).toBe('090000045');
    expect(component.status()).toBe('valid');
  });

  it('marks invalid AFM checksum as invalid after blur', () => {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    input.value = '090000046';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(component.status()).toBe('invalid');
    expect(fixture.nativeElement.textContent).toContain('Invalid');
  });
});
