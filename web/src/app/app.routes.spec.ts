import { Location } from '@angular/common';
import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { NavigationError, Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideAppRouter, toErrorPage } from './app.config';
import { routes } from './app.routes';
import { Demo } from './demo/demo';
import { ErrorPage } from './errors/error-page';
import { NotFound } from './errors/not-found';
import { MapBoard } from './maps/map-board';
import { MapList } from './maps/map-list';
import { SharedMap } from './sharing/shared-map';

// navigateByUrl(url, Component) throws unless that component is the one routed to.
async function harnessFor(config: Routes = routes): Promise<RouterTestingHarness> {
  TestBed.configureTestingModule({
    providers: [provideAppRouter(config), { provide: ErrorHandler, useValue: errorHandler }],
  });
  return RouterTestingHarness.create();
}

const reported: unknown[] = [];
const errorHandler = { handleError: (error: unknown) => reported.push(error) };
beforeEach(() => (reported.length = 0));

const path = () => TestBed.inject(Location).path();
const title = () => TestBed.inject(Title).getTitle();

describe('routes', () => {
  it('redirects the root to the map list', async () => {
    const harness = await harnessFor();
    await harness.navigateByUrl('/', MapList);
    expect(path()).toBe('/maps');
  });

  it('binds the map id from the URL to the board', async () => {
    const harness = await harnessFor();
    const board = await harness.navigateByUrl('/maps/abc', MapBoard);
    expect(board.id()).toBe('abc');
    expect(harness.routeNativeElement?.textContent).toContain('abc');
  });

  it('binds the share token from the URL to the shared map', async () => {
    const harness = await harnessFor();
    const shared = await harness.navigateByUrl('/share/t0k', SharedMap);
    expect(shared.token()).toBe('t0k');
  });

  it('loads the demo', async () => {
    const harness = await harnessFor();
    await harness.navigateByUrl('/demo', Demo);
  });

  it('shows the not-found page at an unknown URL and keeps the URL', async () => {
    const harness = await harnessFor();
    await harness.navigateByUrl('/nope', NotFound);
    expect(path()).toBe('/nope');
  });

  it('shows the error page when a route fails to load, keeping the URL that failed', async () => {
    const harness = await harnessFor([
      { path: 'broken', loadComponent: () => Promise.reject(new Error('chunk missing')) },
      { path: 'error', component: ErrorPage },
    ]);
    await harness.navigateByUrl('/broken', ErrorPage);
    expect(path()).toBe('/broken');
  });

  it('reports the error behind a failed navigation', async () => {
    const chunkMissing = new Error('chunk missing');
    const harness = await harnessFor([
      { path: 'broken', loadComponent: () => Promise.reject(chunkMissing) },
      { path: 'error', component: ErrorPage },
    ]);
    await harness.navigateByUrl('/broken', ErrorPage);
    expect(reported).toEqual([chunkMissing]);
  });

  it('does not redirect to the error page when the error page is what failed', async () => {
    await harnessFor();
    const failure = new NavigationError(1, '/error', new Error('no error page'));
    expect(TestBed.runInInjectionContext(() => toErrorPage(failure))).toBeUndefined();
  });
});

describe('page titles', () => {
  it("adds the app's name to the route's title", async () => {
    const harness = await harnessFor();
    await harness.navigateByUrl('/maps/abc');
    expect(title()).toBe('Map · Meridian');
  });

  it('is just the app name on a route without a title', async () => {
    const harness = await harnessFor([{ path: 'plain', component: Demo }]);
    await harness.navigateByUrl('/plain');
    expect(title()).toBe('Meridian');
  });

  it('gives every route a title of its own', () => {
    const untitled = routes.filter((r) => !r.redirectTo && !r.title).map((r) => r.path);
    expect(untitled).toEqual([]);
  });
});
