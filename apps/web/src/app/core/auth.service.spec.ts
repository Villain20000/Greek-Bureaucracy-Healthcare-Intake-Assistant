import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(() => {
    localStorage.clear();
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    routerSpy.navigate.and.returnValue(Promise.resolve(true));

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: routerSpy },
      ],
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('stores access and refresh tokens on login and computes role/home route', () => {
    service.login('dypa@aitisiflow.gr', 'AitisiFlow2026!').subscribe();

    const req = httpMock.expectOne('/api/auth/login');
    expect(req.request.method).toBe('POST');
    req.flush({
      token: 'jwt-access-1',
      refreshToken: 'refresh-1',
      expiresIn: 900,
      user: {
        id: 'u1',
        email: 'dypa@aitisiflow.gr',
        fullName: 'Georgios Nikolaou',
        role: 'DYPA_OFFICER',
      },
    });

    expect(service.isAuthenticated()).toBeTrue();
    expect(service.token()).toBe('jwt-access-1');
    expect(service.role()).toBe('DYPA_OFFICER');
    expect(service.defaultHomeRoute()).toBe('/review/dypa');
    expect(service.hasAnyRole(['DYPA_OFFICER', 'SYSTEM_ADMIN'])).toBeTrue();
    expect(service.hasAnyRole(['CLINIC_STAFF'])).toBeFalse();
  });

  it('deduplicates concurrent refreshSession calls into a single HTTP request', () => {
    localStorage.setItem('aitisiflow_refresh_token', 'refresh-1');
    // Re-create service so it picks up localStorage
    service = TestBed.runInInjectionContext(() => new AuthService());

    let res1Token = '';
    let res2Token = '';
    service.refreshSession().subscribe((r) => (res1Token = r.token));
    service.refreshSession().subscribe((r) => (res2Token = r.token));

    const req = httpMock.expectOne('/api/auth/refresh');
    req.flush({
      token: 'jwt-access-2',
      refreshToken: 'refresh-2',
      expiresIn: 900,
      user: {
        id: 'u1',
        email: 'citizen@aitisiflow.gr',
        fullName: 'Eleni',
        role: 'CITIZEN',
      },
    });

    expect(res1Token).toBe('jwt-access-2');
    expect(res2Token).toBe('jwt-access-2');
  });

  it('clears session and navigates to /login on logout', () => {
    localStorage.setItem('aitisiflow_token', 'abc');
    localStorage.setItem('aitisiflow_refresh_token', 'ref');
    localStorage.setItem('aitisiflow_user', JSON.stringify({ id: '1', role: 'CITIZEN' }));

    service.logout();
    const req = httpMock.expectOne('/api/auth/logout');
    req.flush(null);

    expect(service.isAuthenticated()).toBeFalse();
    expect(localStorage.getItem('aitisiflow_token')).toBeNull();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
  });
});
