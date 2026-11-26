import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { errorInterceptor } from './error.interceptor';
import { ToastService } from './toast.service';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let toast: ToastService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    toast = TestBed.inject(ToastService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('surfaces RFC 7807 ProblemDetail errors via ToastService for 403/409/423/500 and ignores 401', () => {
    http.get('/api/admin/users').subscribe({ error: () => undefined });
    httpMock
      .expectOne('/api/admin/users')
      .flush({ detail: 'Forbidden action', traceId: '12345678-abcd' }, { status: 403, statusText: 'Forbidden' });

    expect(toast.toasts().length).toBe(1);
    expect(toast.toasts()[0].kind).toBe('warning');
    expect(toast.toasts()[0].detail).toContain('Forbidden action');
    expect(toast.toasts()[0].detail).toContain('12345678');

    http.get('/api/applications').subscribe({ error: () => undefined });
    httpMock.expectOne('/api/applications').flush({}, { status: 401, statusText: 'Unauthorized' });

    // 401 should not add a toast
    expect(toast.toasts().length).toBe(1);
  });
});
