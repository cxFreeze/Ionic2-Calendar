import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CalendarService } from './calendar.service';

const day = (y: number, m: number, d: number) => new Date(y, m, d, 12, 0, 0);

describe('CalendarService', () => {
    function create() {
        TestBed.configureTestingModule({ providers: [CalendarService] });
        return TestBed.inject(CalendarService);
    }

    it('stores a copy of the date', () => {
        const service = create();
        const date = day(2026, 10, 26);
        service.setCurrentDate(date);
        expect(service.currentDate()).not.toBe(date);
        expect(service.currentDate().toDateString()).toBe(date.toDateString());
    });

    it('tells dates pushed by the consumer from dates set by the views', () => {
        const service = create();
        const fromViews: Date[] = [];
        service.currentDateChangedFromViews$.subscribe(d => fromViews.push(d));

        service.setCurrentDate(day(2026, 10, 26), true);
        const parentDate = service.parentDate();
        service.setCurrentDate(day(2026, 10, 27));

        expect(parentDate?.toDateString()).toBe(day(2026, 10, 26).toDateString());
        expect(service.parentDate()).toBe(parentDate);
        expect(fromViews.map(d => d.toDateString())).toEqual([day(2026, 10, 27).toDateString()]);
        expect(service.currentDate().toDateString()).toBe(day(2026, 10, 27).toDateString());
    });
});
