import { EventEmitter } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { CalendarService } from './calendar.service';
import type { CalendarMode, ICalendarComponent, IRange, IView } from './calendar.interface';

/** Local date at noon, the convention the service itself uses to dodge DST edges. */
const day = (y: number, m: number, d: number) => new Date(y, m, d, 12, 0, 0);

describe('CalendarService', () => {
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
      const service = new CalendarService();
      service.setCurrentDate(from);
      const result = service.getAdjacentCalendarDate(mode, direction);
      expect(result.toDateString()).toBe(expected.toDateString());
      expect(result.getHours()).toBe(12);
    });
  });

  it('setCurrentDate copies the date and notifies the right stream', () => {
    const service = new CalendarService();
    const fromParent: Date[] = [];
    const fromChildren: Date[] = [];
    service.currentDateChangedFromParent$.subscribe((d) => fromParent.push(d));
    service.currentDateChangedFromChildren$.subscribe((d) => fromChildren.push(d));

    const date = day(2026, 10, 26);
    service.setCurrentDate(date, true);
    service.setCurrentDate(day(2026, 10, 27));

    expect(fromParent).toHaveLength(1);
    expect(fromChildren).toHaveLength(1);
    expect(service.currentDate).not.toBe(date);
    expect(service.currentDate.toDateString()).toBe(day(2026, 10, 27).toDateString());
  });

  describe('rangeChanged', () => {
    function fakeComponent(range: IRange, eventSource = [] as ICalendarComponent['eventSource']) {
      return {
        range,
        eventSource,
        onDataLoaded: vi.fn(),
        onRangeChanged: new EventEmitter<IRange>(),
      } as unknown as ICalendarComponent & { onDataLoaded: ReturnType<typeof vi.fn> };
    }

    it('in local mode reloads data from the bound event source', () => {
      const service = new CalendarService();
      service.queryMode = 'local';
      const component = fakeComponent({ startTime: day(2026, 10, 1), endTime: day(2026, 10, 2) });
      const emitted: IRange[] = [];
      component.onRangeChanged.subscribe((r) => emitted.push(r));

      service.rangeChanged(component);

      expect(component.onDataLoaded).toHaveBeenCalledOnce();
      expect(emitted).toHaveLength(0);
    });

    it('in remote mode emits the range truncated to midnight', () => {
      const service = new CalendarService();
      service.queryMode = 'remote';
      const component = fakeComponent({ startTime: day(2026, 9, 26), endTime: day(2026, 11, 7) });
      const emitted: IRange[] = [];
      component.onRangeChanged.subscribe((r) => emitted.push(r));

      service.rangeChanged(component);

      expect(component.onDataLoaded).not.toHaveBeenCalled();
      expect(emitted).toHaveLength(1);
      expect(emitted[0].startTime).toEqual(new Date(2026, 9, 26));
      expect(emitted[0].endTime).toEqual(new Date(2026, 11, 7));
    });
  });

  describe('populateAdjacentViews', () => {
    interface FakeView extends IView { label: string }

    function dayComponent(service: CalendarService) {
      const component = {
        mode: 'day' as CalendarMode,
        direction: 0,
        currentViewIndex: 0,
        views: undefined as unknown as FakeView[],
        range: undefined as unknown as IRange,
        getRange: (date: Date): IRange => ({ startTime: date, endTime: date }),
        getViewData: (date: Date): FakeView => ({ label: date.toDateString() }),
      };
      component.range = component.getRange(service.currentDate);
      return component as typeof component & ICalendarComponent;
    }

    const label = (y: number, m: number, d: number) => day(y, m, d).toDateString();

    it('builds [current, next, previous] on first call', () => {
      const service = new CalendarService();
      service.setCurrentDate(day(2026, 10, 26));
      const component = dayComponent(service);

      service.populateAdjacentViews(component);

      expect((component.views as FakeView[]).map((v) => v.label)).toEqual([
        label(2026, 10, 26), label(2026, 10, 27), label(2026, 10, 25),
      ]);
    });

    it('only refreshes the slide ahead when moving forward', () => {
      const service = new CalendarService();
      service.setCurrentDate(day(2026, 10, 26));
      const component = dayComponent(service);
      service.populateAdjacentViews(component);

      // Swiper moved to slide 1 (Nov 27); slide 2 must now hold Nov 28.
      service.setCurrentDate(day(2026, 10, 27));
      component.currentViewIndex = 1;
      component.direction = 1;
      service.populateAdjacentViews(component);

      expect((component.views as FakeView[]).map((v) => v.label)).toEqual([
        label(2026, 10, 26), label(2026, 10, 27), label(2026, 10, 28),
      ]);
    });

    it('only refreshes the slide behind when moving backward', () => {
      const service = new CalendarService();
      service.setCurrentDate(day(2026, 10, 26));
      const component = dayComponent(service);
      service.populateAdjacentViews(component);

      // Swiper moved back to slide 2 (Nov 25); slide 1 must now hold Nov 24.
      service.setCurrentDate(day(2026, 10, 25));
      component.currentViewIndex = 2;
      component.direction = -1;
      service.populateAdjacentViews(component);

      expect((component.views as FakeView[]).map((v) => v.label)).toEqual([
        label(2026, 10, 26), label(2026, 10, 24), label(2026, 10, 25),
      ]);
    });
  });
});
