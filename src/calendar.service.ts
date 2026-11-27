import { Injectable, signal } from '@angular/core';
import { Observable, Subject } from 'rxjs';

/**
 * State shared by a `<calendar>` and its active view, provided by `CalendarComponent` (one instance
 * per calendar, so switching between month, week and day views keeps the same date).
 */
@Injectable()
export class CalendarService {
    private readonly date = signal(new Date());
    private readonly dateFromParent = signal<Date | undefined>(undefined);
    private readonly dateFromViews = new Subject<Date>();

    /** Date the calendar is centred on, whoever set it last (the consumer, a swipe, a selection). */
    readonly currentDate = this.date.asReadonly();

    /** Last date pushed by the consumer through `[currentDate]`: views rebuild around each new one. */
    readonly parentDate = this.dateFromParent.asReadonly();

    /** Dates set by the views (navigation, selection), re-emitted by `CalendarComponent`. */
    readonly currentDateChangedFromViews$: Observable<Date> = this.dateFromViews.asObservable();

    setCurrentDate(value: Date, fromParent = false) {
        const date = new Date(value);
        this.date.set(date);
        if (fromParent) {
            this.dateFromParent.set(date);
        } else {
            this.dateFromViews.next(value);
        }
    }
}
