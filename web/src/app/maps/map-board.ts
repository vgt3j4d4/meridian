import { Component, input } from '@angular/core';

@Component({
  selector: 'mer-map-board',
  template: `
    <main>
      <h1>Map</h1>
      <p>The board for map {{ id() }} arrives with #19.</p>
    </main>
  `,
})
export class MapBoard {
  /** The map's id, bound from the `:id` route param. */
  readonly id = input.required<string>();
}
