import { describe, expect, it } from 'vitest';
import type { CalendarMode, IDisplayEvent, IEvent } from './calendar.interface';
import {
    buildAdjacentViews,
    calculatePosition,
    dayDifference,
    getAdjacentCalendarDate,
    placeEvents,
    toMidnightRange
} from './calendar.utils';

/** Local date at noon, the convention the calendar itself uses to dodge DST edges. */
const day = (y: number, m: number, d: number) => new Date(y, m, d, 12, 0, 0);

describe('getAdjacentCalendarDate', () => {
    const cases: [CalendarMode, number, Date, Date][] = [
        ['day', 1, day(2026, 10, 30), day(2026, 11, 1)],
        ['day', -1, day(2027, 0, 1), day(2026, 11, 31)],
        ['week', 1, day(2026, 10, 26), day(2026, 11, 3)],
        ['week', -1, day(2026, 10, 3), day(2026, 9, 27)],
        ['month', 1, day(2026, 10, 26), day(2026, 11, 26)],
        ['month', -1, day(2026, 0, 15), day(2025, 11, 15)],
        // Month steps clamp to the last day of the target month.
        ['month', 1, day(2027, 0, 31), day(2027, 1, 28)],
        ['month', 1, day(2028, 0, 31), day(2028, 1, 29)],
        ['month', -1, day(2026, 2, 31), day(2026, 1, 28)],
    ];

    it.each(cases)('%s %i from %s', (mode, direction, from, expected) => {
        const result = getAdjacentCalendarDate(from, mode, direction);
        expect(result.toDateString()).toBe(expected.toDateString());
        expect(result.getHours()).toBe(12);
    });
});

describe('dayDifference', () => {
    it('counts calendar days whatever the time of day', () => {
        expect(dayDifference(new Date(2026, 9, 26, 23, 59), new Date(2026, 9, 27, 0, 1))).toBe(1);
        expect(dayDifference(day(2026, 10, 26), day(2026, 9, 26))).toBe(-31);
    });
});

describe('toMidnightRange', () => {
    it('moves both bounds to local midnight', () => {
        expect(toMidnightRange({ startTime: day(2026, 9, 26), endTime: day(2026, 11, 7) })).toEqual({
            startTime: new Date(2026, 9, 26),
            endTime: new Date(2026, 11, 7),
        });
    });
});

describe('buildAdjacentViews', () => {
    const build = (offset: number) => `offset ${offset}`;

    it('builds [current, next, previous] around slide 0 on first display', () => {
        expect(buildAdjacentViews([], 0, 0, build)).toEqual(['offset 0', 'offset 1', 'offset -1']);
    });

    it('rebuilds every slide around the current one when direction is 0', () => {
        expect(buildAdjacentViews(['a', 'b', 'c'], 2, 0, build)).toEqual(['offset 1', 'offset -1', 'offset 0']);
    });

    it('only rebuilds the slide ahead after a swipe forward', () => {
        // Swiper moved to slide 1: slide 2 must now hold the period after it.
        expect(buildAdjacentViews(['nov 26', 'nov 27', 'nov 25'], 1, 1, build)).toEqual(['nov 26', 'nov 27', 'offset 1']);
    });

    it('only rebuilds the slide behind after a swipe backward', () => {
        // Swiper moved back to slide 2: slide 1 must now hold the period before it.
        expect(buildAdjacentViews(['nov 26', 'nov 27', 'nov 25'], 2, -1, build)).toEqual(['nov 26', 'offset -1', 'nov 25']);
    });

    it('returns a new array', () => {
        const views = ['a', 'b', 'c'];
        expect(buildAdjacentViews(views, 0, 1, build)).not.toBe(views);
    });
});

describe('event layout', () => {
    const event = { title: 'e', allDay: false, startTime: new Date(), endTime: new Date() } as IEvent;
    const display = (startIndex: number, endIndex: number): IDisplayEvent =>
        ({ event, startIndex, endIndex, startOffset: 0, endOffset: 0, position: 0 });

    it('puts overlapping events side by side and shares the width', () => {
        const events = [display(10, 12), display(11, 13), display(14, 15)];
        placeEvents(events, 24, 1, false);
        const [a, b, c] = [...events].sort((x, y) => x.startIndex - y.startIndex);
        expect([a.position, b.position, c.position]).toEqual([0, 1, 0]);
        expect([a.overlapNumber, b.overlapNumber, c.overlapNumber]).toEqual([2, 2, 1]);
    });

    it('mirrors columns in rtl', () => {
        const events = [display(10, 12), display(11, 13)];
        calculatePosition(events, 1, true);
        expect(events.map(e => e.position)).toEqual([1, 0]);
    });
});
