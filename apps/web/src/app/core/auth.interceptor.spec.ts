import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let authStub: jasmine.SpyObj<AuthService>;

  beforeEach(() => {
    authStub = jasmine.createSpyObj('AuthService', ['token', 'refreshSession']);
    authStub.token.and.returnValue('initial-jwt');

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: authStub },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('attaches Bearer token on /api requests and skips auth endpoints', () => {
    http.get('/api/applications').subscribe();
    const appReq = httpMock.expectOne('/api/applications');
    expect(appReq.request.headers.get('Authorization')).toBe('Bearer initial-jwt');
    appReq.flush([]);

    http.post('/api/auth/login', {}).subscribe();
    const loginReq = httpMock.expectOne('/api/auth/login');
    expect(loginReq.request.headers.has('Authorization')).toBeFalse();
    loginReq.flush({});
  });

  it('refreshes token on 401 and retries the original request', () => {
    authStub.refreshSession.and.returnValue(
      of({
        token: 'refreshed-jwt',
        user: { id: '1', email: 'a@b.gr', fullName: 'A', role: 'CITIZEN' },
      }),
    );

    let result: unknown;
    http.get('/api/applications').subscribe((res) => (result = res));

    const first = httpMock.expectOne('/api/applications');
    first.flush({ detail: 'Expired' }, { status: 401, statusText: 'Unauthorized' });

    const retry = httpMock.expectOne('/api/applications');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer refreshed-jwt');
    retry.flush([{ id: 'app-1' }]);

    expect(result).toEqual([{ id: 'app-1' }]);
    expect(authStub.refreshSession).toHaveBeenCalledTimes(1);
  });
});
