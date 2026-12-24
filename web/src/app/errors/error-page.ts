import { DOCUMENT } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  selector: 'mer-error-page',
  template: `
    <main>
      <h1>Something went wrong</h1>
      <p>This page could not be loaded.</p>
      <button type="button" (click)="reload()">Reload</button>
      <a routerLink="/maps">Go to your maps</a>
    </main>
  `,
})
export class ErrorPage {
  private readonly location = inject(DOCUMENT).location;

  /** Reloads the address the user tried, which the redirect here left unchanged. */
  protected reload(): void {
    this.location.reload();
  }
}
