import { Routes } from '@angular/router';
import { adminGuard, edicionDatosGuard, sesionGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  // Página por defecto: entrar a la raíz de la app lleva al login. `pathMatch: 'full'` para que
  // solo capture la URL vacía y no, por prefijo, todas las rutas del Shell de abajo.
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  // Fuera del Shell: el login no lleva sidebar ni cabecera del dashboard.
  {
    path: 'login',
    loadComponent: () => import('./auth/login/login').then(m => m.Login),
  },
  // Pública (sin guard): enlace del correo de invitación, ?token=...
  {
    path: 'crear-contrasena',
    loadComponent: () => import('./auth/set-password/set-password').then(m => m.SetPassword),
    data: { modo: 'invitacion' },
  },
  // Pública: "¿Olvidó su contraseña?" del login; pide el correo para enviar el enlace.
  {
    path: 'recuperar-contrasena',
    loadComponent: () =>
      import('./auth/forgot-password/forgot-password').then(m => m.ForgotPassword),
  },
  // Pública: enlace del correo de recuperación, ?token=... Misma vista que crear-contrasena,
  // con otros textos y otros endpoints (ver ModoContrasena).
  {
    path: 'restablecer-contrasena',
    loadComponent: () => import('./auth/set-password/set-password').then(m => m.SetPassword),
    data: { modo: 'recuperacion' },
  },
  // Todo lo del Shell exige sesión; algunas vistas además piden rol (ver core/guards).
  {
    path: '',
    loadComponent: () => import('./layout/shell/shell').then(m => m.Shell),
    canActivate: [sesionGuard],
    children: [
      {
        path: 'carga-datos',
        canActivate: [edicionDatosGuard],
        loadComponent: () =>
          import('./features/dashboard/data-upload/data-upload').then(m => m.DataUpload),
      },
      // Directorio de cuentas: dentro del Shell (con sidebar) pero sin filtros de tanque/año/mes.
      {
        path: 'user-list',
        canActivate: [adminGuard],
        loadComponent: () => import('./auth/user-list/user-list').then(m => m.UserList),
      },
      // Configuración de límites: solo Admin (los demás ven la opción deshabilitada en el engranaje).
      {
        path: 'operational-limits',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/operational-limits/operational-limits').then(m => m.OperationalLimits),
      },
      {
        path: '',
        loadComponent: () =>
          import('./features/dashboard/dashboard-shell/dashboard-shell').then(m => m.DashboardShell),
        children: [
          // Home: a donde lleva el login al ingresar. Ya no vive en '' (esa URL es del login).
          {
            path: 'overview',
            loadComponent: () =>
              import('./features/dashboard/overview/overview').then(m => m.Overview),
          },
          {
            path: 'corrosion',
            loadComponent: () =>
              import('./features/dashboard/tabs/corrosion/corrosion').then(m => m.Corrosion),
          },
          {
            path: 'thps-tolerance',
            loadComponent: () =>
              import('./features/dashboard/tabs/thps-tolerance/thps-tolerance').then(
                m => m.ThpsTolerance,
              ),
          },
          {
            path: 'microbiology',
            loadComponent: () =>
              import('./features/dashboard/tabs/microbiology/microbiology').then(m => m.Microbiology),
          },
          {
            path: 'physicochemistry',
            loadComponent: () =>
              import('./features/dashboard/tabs/physicochemistry/physicochemistry').then(
                m => m.Physicochemistry,
              ),
          },
          {
            path: 'analytics',
            loadComponent: () =>
              import('./features/dashboard/tabs/analytics/analytics').then(m => m.Analytics),
          },
        ],
      },
    ],
  },
];
