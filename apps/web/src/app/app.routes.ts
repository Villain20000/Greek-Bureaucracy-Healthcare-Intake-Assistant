import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    canActivate: [roleGuard(['CITIZEN', 'SYSTEM_ADMIN'])],
    loadComponent: () => import('./features/citizen/dashboard.component').then((m) => m.DashboardComponent),
  },
  {
    path: 'applications/:id',
    canActivate: [roleGuard(['CITIZEN', 'CLINIC_STAFF', 'SYSTEM_ADMIN'])],
    loadComponent: () => import('./features/citizen/wizard.component').then((m) => m.WizardComponent),
  },
  {
    path: 'review/dypa',
    canActivate: [roleGuard(['DYPA_OFFICER'])],
    loadComponent: () => import('./features/dypa/dypa-queue.component').then((m) => m.DypaQueueComponent),
  },
  {
    path: 'review/clinic',
    canActivate: [roleGuard(['CLINIC_STAFF'])],
    loadComponent: () => import('./features/clinic/clinic-desk.component').then((m) => m.ClinicDeskComponent),
  },
  {
    path: 'studio',
    canActivate: [roleGuard(['SCHEMA_ARCHITECT', 'SYSTEM_ADMIN'])],
    loadComponent: () => import('./features/studio/template-studio.component').then((m) => m.TemplateStudioComponent),
  },
  {
    path: 'admin',
    canActivate: [roleGuard(['SYSTEM_ADMIN'])],
    loadComponent: () => import('./features/admin/admin-console.component').then((m) => m.AdminConsoleComponent),
  },
  {
    path: '**',
    canActivate: [authGuard],
    redirectTo: '',
  },
];
