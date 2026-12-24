import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  selector: 'mer-not-found',
  template: `
    <main>
      <h1>Page not found</h1>
      <p>There is nothing at this address.</p>
      <a routerLink="/maps">Go to your maps</a>
    </main>
  `,
})
export class NotFound {}
