import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import type { ProblemDetailError } from '@aitisiflow/shared';
import { ToastService } from './toast.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);

  return next(req).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && req.url.startsWith('/api')) {
        // 401 is handled by authInterceptor or login form
        if (err.status !== 401) {
          const problem = err.error as Partial<ProblemDetailError> | null;
          const detail = problem?.detail || problem?.message || err.message || 'Unexpected server error';
          const traceSuffix = problem?.traceId ? ` (Trace: ${problem.traceId.slice(0, 8)})` : '';

          if (err.status === 403) {
            toast.warning('Access Denied', `${detail}${traceSuffix}`);
          } else if (err.status === 409) {
            toast.warning('Conflict Detected', `${detail}${traceSuffix}`);
          } else if (err.status === 423 || err.status === 429) {
            toast.error('Security Throttle', `${detail}${traceSuffix}`);
          } else if (err.status >= 500) {
            toast.error('Server Error', `${detail}${traceSuffix}`);
          }
        }
      }
      return throwError(() => err);
    }),
  );
};
