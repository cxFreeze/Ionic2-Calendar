import { NgModule } from '@angular/core';
import { CalendarComponent } from './calendar';

/**
 * @deprecated `CalendarComponent` is standalone: import it directly in your component's or
 * NgModule's `imports` instead. This module is kept for backward compatibility and will be
 * removed in a future major version.
 */
@NgModule({
    imports: [CalendarComponent],
    exports: [CalendarComponent]
})
export class NgCalendarModule {}
