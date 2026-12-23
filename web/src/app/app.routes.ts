import { Routes } from '@angular/router';
import { ErrorPage } from './errors/error-page';
import { NotFound } from './errors/not-found';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'maps' },
  {
    path: 'maps',
    title: 'Maps',
    loadComponent: () => import('./maps/map-list').then((m) => m.MapList),
  },
  {
    path: 'maps/:id',
    title: 'Map',
    loadComponent: () => import('./maps/map-board').then((m) => m.MapBoard),
  },
  {
    path: 'demo',
    title: 'Demo',
    loadComponent: () => import('./demo/demo').then((m) => m.Demo),
  },
  {
    path: 'share/:token',
    title: 'Shared map',
    loadComponent: () => import('./sharing/shared-map').then((m) => m.SharedMap),
  },
  // Eager, so they still render when a lazy chunk cannot be loaded.
  { path: 'error', title: 'Something went wrong', component: ErrorPage },
  { path: '**', title: 'Page not found', component: NotFound },
];
