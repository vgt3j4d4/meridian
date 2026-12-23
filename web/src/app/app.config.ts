import {
  ApplicationConfig,
  EnvironmentProviders,
  ErrorHandler,
  Provider,
  inject,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  NavigationError,
  RedirectCommand,
  Router,
  Routes,
  TitleStrategy,
  provideRouter,
  withComponentInputBinding,
  withNavigationErrorHandler,
} from '@angular/router';
import { routes } from './app.routes';
import { MeridianTitleStrategy } from './title-strategy';

const ERROR_PAGE = '/error';

/**
 * A navigation that fails, such as a lazy chunk gone after a deploy, shows the error page
 * while the address bar shows the URL that failed, so reloading retries it. The redirect
 * would swallow the error, so it is reported first. A failure on the way to the error page
 * itself is left to the router, rather than redirecting there again forever.
 */
export function toErrorPage(error: NavigationError): RedirectCommand | undefined {
  inject(ErrorHandler).handleError(error.error);
  const router = inject(Router);
  const errorPage = router.parseUrl(ERROR_PAGE);
  if (router.serializeUrl(router.parseUrl(error.url)) === router.serializeUrl(errorPage)) {
    return undefined;
  }
  return new RedirectCommand(errorPage, { browserUrl: error.url });
}

/** The app's router, set up the same way for any route table, so specs can swap the routes. */
export function provideAppRouter(config: Routes = routes): (Provider | EnvironmentProviders)[] {
  return [
    provideRouter(config, withComponentInputBinding(), withNavigationErrorHandler(toErrorPage)),
    { provide: TitleStrategy, useClass: MeridianTitleStrategy },
  ];
}

export const appConfig: ApplicationConfig = {
  providers: [provideBrowserGlobalErrorListeners(), provideAppRouter()],
};
