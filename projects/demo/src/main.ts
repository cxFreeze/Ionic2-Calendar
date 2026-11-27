import { provideZoneChangeDetection, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideIonicAngular } from '@ionic/angular';
import { App } from './app/app';

// `ng serve demo` loads zone.js through the polyfills; `ng serve demo -c zoneless` does not.
// The change detection provider follows whatever was actually loaded.
declare const Zone: unknown;
const zoneLoaded = typeof Zone !== 'undefined';

bootstrapApplication(App, {
  providers: [
    zoneLoaded ? provideZoneChangeDetection({ eventCoalescing: true }) : provideZonelessChangeDetection(),
    provideIonicAngular({}),
  ],
}).then(() => console.info(`[demo] change detection: ${zoneLoaded ? 'zone.js' : 'zoneless'}`))
  .catch((err) => console.error(err));
