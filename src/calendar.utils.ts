import { effect, untracked } from '@angular/core';
import type { CalendarMode, IDisplayEvent, IEvent, IRange } from './calendar.interface';

export const ONE_HOUR = 3600000;
export const ONE_DAY = 86400000;

/** Number of slides in each view's Swiper loop: previous, current and next period. */
export const SLIDE_COUNT = 3;

/**
 * The date `direction` periods away from `date` (a day, a week or a month depending on `mode`), at
 * noon to stay clear of DST transitions. Month steps clamp to the last day of the target month.
 */
export function getAdjacentCalendarDate(date: Date, mode: CalendarMode, direction: number): Date {
    const year = date.getFullYear(),
        month = date.getMonth() + (mode === 'month' ? direction : 0),
        day = date.getDate() + direction * (mode === 'week' ? 7 : mode === 'day' ? 1 : 0);

    const adjacent = new Date(year, month, day, 12, 0, 0);
    if (mode === 'month') {
        const firstDayInNextMonth = new Date(year, month + 1, 1, 12, 0, 0);
        if (firstDayInNextMonth.getTime() <= adjacent.getTime()) {
            return new Date(firstDayInNextMonth.getTime() - ONE_DAY);
        }
    }
    return adjacent;
}

/** Whole calendar days from `from` to `to`, ignoring the time of day and DST. */
export function dayDifference(from: Date, to: Date): number {
    return Math.round(
        (Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) -
            Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / ONE_DAY
    );
}

/** The range sent to the consumer in remote mode: both bounds moved to local midnight. */
export function toMidnightRange(range: IRange): IRange {
    const toMidnight = (time: Date) => {
        const date = new Date(time.getTime());
        date.setHours(0);
        // On a DST day, midnight may not exist: setHours(0) then lands on 23:00 the day before.
        if (date.getHours() === 23) {
            date.setTime(date.getTime() + ONE_HOUR);
        }
        return date;
    };
    return { startTime: toMidnight(range.startTime), endTime: toMidnight(range.endTime) };
}

/**
 * The local-time span an event covers. All-day events are expressed in UTC midnights (see the
 * README): they cover the matching local days, from midnight to midnight.
 */
export function localTimeSpan(event: IEvent): { startTime: Date; endTime: Date } {
    if (!event.allDay) {
        return { startTime: event.startTime, endTime: event.endTime };
    }
    const toLocalDay = (date: Date) => new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
    return { startTime: toLocalDay(event.startTime), endTime: toLocalDay(event.endTime) };
}

/** Background events of `eventSource` overlapping the slot [`start`, `end`), except the hidden ones. */
export function backgroundEventsBetween(eventSource: readonly IEvent[] | undefined, start: Date, end: Date): IEvent[] {
    return (eventSource ?? []).filter(event => {
        if (!event.background || event.hideInWeekAndDay) {
            return false;
        }
        const span = localTimeSpan(event);
        return span.startTime < end && span.endTime > start;
    });
}

/** Slide holding the period `offset` steps away from the one shown on `currentIndex`. */
export function slideIndexAt(currentIndex: number, offset: number): number {
    return (currentIndex + offset + SLIDE_COUNT) % SLIDE_COUNT;
}

/**
 * The views of the three slides once the current slide is `currentIndex`, as a new array.
 * - `direction` 0 (first display, date pushed by the consumer…): every slide is rebuilt around the
 *   current slide.
 * - `direction` ±1 (the user swiped): the current and opposite slides are kept, only the slide now
 *   ahead in that direction is rebuilt.
 * `build(offset)` returns the view `offset` periods away from the current date.
 */
export function buildAdjacentViews<T>(views: readonly T[], currentIndex: number, direction: number, build: (offset: number) => T): T[] {
    if (direction === 0 || views.length !== SLIDE_COUNT) {
        return Array.from({ length: SLIDE_COUNT }, (_, slide) => {
            const offset = slideIndexAt(slide, -currentIndex);
            return build(offset === 2 ? -1 : offset);
        });
    }
    const next = [...views];
    next[slideIndexAt(currentIndex, direction)] = build(direction);
    return next;
}

/** A copy of `items` with `item` at `index`. */
export function replaceAt<T>(items: readonly T[], index: number, item: T): T[] {
    const copy = [...items];
    copy[index] = item;
    return copy;
}

/**
 * Runs `reaction` each time the signals read by `source` change, skipping the initial value (which
 * the component handles in ngOnInit, once all its inputs are set). Must be called in an injection
 * context. This is the signal counterpart of an `ngOnChanges` that ignores the first change.
 */
export function onChanges<T>(source: () => T, reaction: (value: T) => void): void {
    let initial = true;
    effect(() => {
        const value = source();
        if (initial) {
            initial = false;
            return;
        }
        untracked(() => reaction(value));
    });
}

/* ---------------------------------------------------------------------------------------------- */
/* Layout of overlapping events, shared by the week and day views                                  */
/* ---------------------------------------------------------------------------------------------- */

export function compareEventByStartOffset(eventA: IDisplayEvent, eventB: IDisplayEvent): number {
    return eventA.startOffset - eventB.startOffset;
}

function overlap(event1: IDisplayEvent, event2: IDisplayEvent, hourParts: number): boolean {
    let earlyEvent = event1,
        lateEvent = event2;
    if (event1.startIndex > event2.startIndex || (event1.startIndex === event2.startIndex && event1.startOffset > event2.startOffset)) {
        earlyEvent = event2;
        lateEvent = event1;
    }

    if (earlyEvent.endIndex <= lateEvent.startIndex) {
        return false;
    }
    return !(earlyEvent.endIndex - lateEvent.startIndex === 1 && earlyEvent.endOffset + lateEvent.startOffset >= hourParts);
}

/** Assigns each event the left-most column (`position`) free of overlapping events. Mutates `events`. */
export function calculatePosition(events: IDisplayEvent[], hourParts: number, rtl: boolean): void {
    const len = events.length,
        isForbidden: boolean[] = new Array(len);
    let maxColumn = 0;

    for (let i = 0; i < len; i += 1) {
        let col: number;
        for (col = 0; col < maxColumn; col += 1) {
            isForbidden[col] = false;
        }
        for (let j = 0; j < i; j += 1) {
            if (overlap(events[i], events[j], hourParts)) {
                isForbidden[events[j].position] = true;
            }
        }
        for (col = 0; col < maxColumn; col += 1) {
            if (!isForbidden[col]) {
                break;
            }
        }
        if (col < maxColumn) {
            events[i].position = col;
        } else {
            events[i].position = maxColumn++;
        }
    }

    if (rtl) {
        for (let i = 0; i < len; i += 1) {
            events[i].position = maxColumn - 1 - events[i].position;
        }
    }
}

/**
 * Sets `overlapNumber` (how many columns share the width) on every event of each group of
 * transitively overlapping events. Mutates `orderedEvents`.
 */
function calculateWidth(orderedEvents: IDisplayEvent[], size: number, hourParts: number): void {
    const totalSize = size * hourParts,
        cells: { calculated: boolean; events: IDisplayEvent[] }[] = new Array(totalSize);

    // sort by position in descending order, the right most columns should be calculated first
    orderedEvents.sort((eventA, eventB) => eventB.position - eventA.position);
    for (let i = 0; i < totalSize; i += 1) {
        cells[i] = { calculated: false, events: [] };
    }
    const len = orderedEvents.length;
    for (let i = 0; i < len; i += 1) {
        const event = orderedEvents[i];
        let index = event.startIndex * hourParts + event.startOffset;
        while (index < event.endIndex * hourParts - event.endOffset) {
            cells[index].events.push(event);
            index += 1;
        }
    }

    for (let i = 0; i < len; i += 1) {
        let event: IDisplayEvent | undefined = orderedEvents[i];
        if (event.overlapNumber) {
            continue;
        }
        const overlapNumber = event.position + 1;
        event.overlapNumber = overlapNumber;
        const eventQueue = [event];
        while ((event = eventQueue.shift())) {
            let index = event.startIndex * hourParts + event.startOffset;
            while (index < event.endIndex * hourParts - event.endOffset) {
                if (!cells[index].calculated) {
                    cells[index].calculated = true;
                    for (const currentEventInCell of cells[index].events) {
                        if (!currentEventInCell.overlapNumber) {
                            currentEventInCell.overlapNumber = overlapNumber;
                            eventQueue.push(currentEventInCell);
                        }
                    }
                }
                index += 1;
            }
        }
    }
}

/** Computes column (`position`) and width (`overlapNumber`) of timed events. Mutates `orderedEvents`. */
export function placeEvents(orderedEvents: IDisplayEvent[], hourRange: number, hourParts: number, rtl: boolean): void {
    calculatePosition(orderedEvents, hourParts, rtl);
    calculateWidth(orderedEvents, hourRange, hourParts);
}
