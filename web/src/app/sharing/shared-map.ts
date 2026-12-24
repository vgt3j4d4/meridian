import { Component, input } from '@angular/core';

@Component({
  selector: 'mer-shared-map',
  template: `
    <main>
      <h1>Shared map</h1>
      <p>The read-only board arrives with #33.</p>
    </main>
  `,
})
export class SharedMap {
  /** The share token, bound from the `:token` route param. */
  readonly token = input.required<string>();
}
