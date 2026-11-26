import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

const AUTH_BYPASS_PATHS = ['/api/auth/login', '/api/auth/register', '/api/auth/refresh', '/api/auth/logout'];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.token();
  const isApi = req.url.startsWith('/api');
  const isAuthBypass = AUTH_BYPASS_PATHS.some((path) => req.url.startsWith(path));

  const authedReq =
    token && isApi && !isAuthBypass
      ? req.clone({
          setHeaders: {
            Authorization: `Bearer ${token}`,
          },
        })
      : req;

  return next(authedReq).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && isApi && !isAuthBypass) {
        return auth.refreshSession().pipe(
          switchMap((res) =>
            next(
              req.clone({
                setHeaders: {
                  Authorization: `Bearer ${res.token}`,
                },
              }),
            ),
          ),
        );
      }
      return throwError(() => err);
    }),
  );
};
