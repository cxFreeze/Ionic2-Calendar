import { Component, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
// Imported from the package entry point, like a consumer would.
import { CalendarComponent, NgCalendarModule } from './index';
import type { CalendarMode, IEvent, IRange, ITimeSelected, QueryMode } from './index';

/**
 * Behaviour tests written against the public API only (inputs, outputs, rendered DOM), so they
 * keep guarding the calendar while its internals move to standalone / OnPush / signals.
 */

@Component({
  imports: [CalendarComponent],
  template: `
    <calendar
      [calendarMode]="mode()"
      [currentDate]="currentDate()"
      [eventSource]="events()"
      [queryMode]="queryMode()"
      [startingDayMonth]="1"
      [startingDayWeek]="1"
      [startHour]="startHour()"
      [endHour]="endHour()"
      [markDisabled]="markDisabled"
      [sliderOptions]="sliderOptions"
      (onTitleChanged)="titles.push($event)"
      (onTimeSelected)="timesSelected.push($event)"
      (onDayHeaderSelected)="dayHeadersSelected.push($event)"
      (onEventSelected)="eventsSelected.push($event)"
      (onRangeChanged)="ranges.push($event)"
      (onCurrentDateChanged)="currentDates.push($event)">
    </calendar>
  `,
})
class HostComponent {
  readonly calendar = viewChild.required(CalendarComponent);

  readonly mode = signal<CalendarMode>('month');
  readonly currentDate = signal(new Date(2026, 10, 26, 12));
  readonly events = signal<IEvent[]>([]);
  readonly queryMode = signal<QueryMode>('local');
  readonly startHour = signal(0);
  readonly endHour = signal(24);
  // speed 0 makes Swiper fire its transition-end callbacks synchronously (jsdom has no CSS transitions).
  readonly sliderOptions = { speed: 0 };
  readonly markDisabled = (date: Date) => date.getFullYear() === 2026 && date.getMonth() === 10 && date.getDate() === 13;

  readonly titles: string[] = [];
  readonly timesSelected: ITimeSelected[] = [];
  readonly dayHeadersSelected: ITimeSelected[] = [];
  readonly eventsSelected: IEvent[] = [];
  readonly ranges: IRange[] = [];
  readonly currentDates: Date[] = [];
}

/**
 * A consumer that binds no output at all. Output listeners mark the host view dirty, which hides
 * missing change detection inside the calendar; this host does not, so after a programmatic slide
 * only the calendar itself can get its new view on screen.
 */
@Component({
  // Imports the deprecated NgModule on purpose, to keep the backward-compatible entry point covered.
  imports: [NgCalendarModule],
  template: `<calendar [calendarMode]="mode()" [currentDate]="currentDate" [startingDayMonth]="1" [startingDayWeek]="1" [sliderOptions]="sliderOptions"></calendar>`,
})
class SilentHostComponent {
  readonly calendar = viewChild.required(CalendarComponent);
  readonly mode = signal<CalendarMode>('month');
  readonly currentDate = new Date(2026, 10, 26, 12);
  readonly sliderOptions = { speed: 0 };
}

interface Setup {
  mode?: CalendarMode;
  currentDate?: Date;
  events?: IEvent[];
  queryMode?: QueryMode;
  startHour?: number;
  endHour?: number;
}

/**
 * `ng test` loads zone.js; `ng test -c zoneless` does not. Without zone.js the fixture is never
 * refreshed by hand: the calendar has to schedule its own change detection (signals, markForCheck,
 * template events), exactly like in a zoneless app.
 */
const zoneLoaded = typeof (globalThis as { Zone?: unknown }).Zone !== 'undefined';

async function settle(fixture: ComponentFixture<HostComponent>) {
  if (zoneLoaded) fixture.detectChanges();
  await fixture.whenStable();
  // onTitleChanged is an async EventEmitter: let its macrotask run, then render what it changed.
  await new Promise((resolve) => setTimeout(resolve));
  if (zoneLoaded) fixture.detectChanges();
  await fixture.whenStable();
}

async function render(setup: Setup = {}) {
  TestBed.configureTestingModule({ imports: [HostComponent] });
  const fixture = TestBed.createComponent(HostComponent);
  const host = fixture.componentInstance;
  if (setup.mode) host.mode.set(setup.mode);
  if (setup.currentDate) host.currentDate.set(setup.currentDate);
  if (setup.events) host.events.set(setup.events);
  if (setup.queryMode) host.queryMode.set(setup.queryMode);
  if (setup.startHour !== undefined) host.startHour.set(setup.startHour);
  if (setup.endHour !== undefined) host.endHour.set(setup.endHour);
  await settle(fixture);
  return { fixture, host, el: fixture.nativeElement as HTMLElement };
}

const timed = (title: string, start: Date, end: Date): IEvent => ({ title, startTime: start, endTime: end, allDay: false });
/** All-day events are expressed in UTC midnights, as documented in the README. */
const allDay = (title: string, y: number, m: number, d: number, days = 1): IEvent => ({
  title,
  startTime: new Date(Date.UTC(y, m, d)),
  endTime: new Date(Date.UTC(y, m, d + days)),
  allDay: true,
});
const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

afterEach(() => TestBed.resetTestingModule());

describe('CalendarComponent – month view', () => {
  /** Cells of the active month table (only the active slide is clickable). */
  const cells = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>('table.monthview-datetable td[tappable]'));
  // With Monday as first day, November 2026 is displayed from Mon Oct 26 to Sun Dec 6.
  const indexOf = (month: number, date: number) =>
    Math.round((new Date(2026, month, date).getTime() - new Date(2026, 9, 26).getTime()) / 86400000);

  it('renders six weeks starting on the configured weekday and emits the title', async () => {
    const { el, host } = await render();

    const grid = cells(el);
    expect(grid).toHaveLength(42);
    expect(text(grid[0])).toBe('26');
    expect(text(grid[6])).toBe('1');
    expect(text(grid[41])).toBe('6');
    expect(grid[0].classList).toContain('text-muted');
    expect(grid[6].classList).not.toContain('text-muted');
    expect(grid[indexOf(10, 26)].classList).toContain('monthview-selected');
    expect(host.titles.at(-1)).toBe('November 2026');
  });

  it('marks the days covered by events', async () => {
    const { el } = await render({
      events: [
        timed('Single', new Date(2026, 10, 17, 10), new Date(2026, 10, 17, 11)),
        timed('Overnight', new Date(2026, 10, 20, 22), new Date(2026, 10, 21, 2)),
        timed('Previous month', new Date(2026, 9, 28, 9), new Date(2026, 9, 28, 10)),
        timed('Out of range', new Date(2027, 0, 10, 9), new Date(2027, 0, 10, 10)),
        allDay('Three days', 2026, 10, 3, 3),
      ],
    });

    const withEvent = cells(el)
      .map((cell, i) => (cell.classList.contains('monthview-primary-with-event') || cell.classList.contains('monthview-secondary-with-event') ? i : -1))
      .filter((i) => i >= 0);

    expect(withEvent).toEqual([
      indexOf(9, 28),
      indexOf(10, 3), indexOf(10, 4), indexOf(10, 5),
      indexOf(10, 17),
      indexOf(10, 20), indexOf(10, 21),
    ]);
    expect(cells(el)[indexOf(9, 28)].classList).toContain('monthview-secondary-with-event');
    expect(cells(el)[indexOf(10, 17)].classList).toContain('monthview-primary-with-event');
  });

  it('selecting a day emits its events and lists them', async () => {
    const meeting = timed('Meeting', new Date(2026, 10, 17, 10), new Date(2026, 10, 17, 11));
    const { el, host, fixture } = await render({ events: [meeting] });

    cells(el)[indexOf(10, 17)].click();
    await settle(fixture);

    const selection = host.timesSelected.at(-1)!;
    expect(selection.selectedTime.toDateString()).toBe(new Date(2026, 10, 17).toDateString());
    expect(selection.events).toEqual([meeting]);
    expect(selection.disabled).toBe(false);
    expect(cells(el)[indexOf(10, 17)].classList).toContain('monthview-selected');
    expect(cells(el)[indexOf(10, 26)].classList).not.toContain('monthview-selected');
    expect(text(el.querySelector('.event-detail-container'))).toContain('Meeting');
  });

  it('flags disabled days', async () => {
    const { el, host, fixture } = await render();

    const cell = cells(el)[indexOf(10, 13)];
    expect(cell.classList).toContain('monthview-disabled');
    cell.click();
    await settle(fixture);
    expect(host.timesSelected.at(-1)!.disabled).toBe(true);
  });

  it('in remote mode asks for the displayed range', async () => {
    const { host } = await render({ queryMode: 'remote' });

    expect(host.ranges.at(-1)).toEqual({ startTime: new Date(2026, 9, 26), endTime: new Date(2026, 11, 7) });
  });

  it('follows currentDate changes from the parent', async () => {
    const { el, host, fixture } = await render();

    host.currentDate.set(new Date(2027, 1, 15, 12));
    await settle(fixture);

    expect(host.titles.at(-1)).toBe('February 2027');
    // Feb 1st 2027 is a Monday, so the grid starts on it.
    expect(text(cells(el)[0])).toBe('1');
    expect(host.currentDates.at(-1)!.toDateString()).toBe(new Date(2027, 1, 15).toDateString());
  });

  it('slideNext / slidePrev move one month', async () => {
    const { el, host, fixture } = await render();

    host.calendar().slideNext();
    await settle(fixture);
    expect(host.titles.at(-1)).toBe('December 2026');
    expect(host.currentDates.at(-1)!.toDateString()).toBe(new Date(2026, 11, 26).toDateString());
    // December 2026 starts on a Tuesday: the grid shows Mon Nov 30 first, Dec 26 is selected.
    expect(text(cells(el)[0])).toBe('30');
    expect(text(cells(el)[1])).toBe('1');
    expect(cells(el)[26].classList).toContain('monthview-selected');

    host.calendar().slidePrev();
    host.calendar().slidePrev();
    await settle(fixture);
    expect(host.titles.at(-1)).toBe('October 2026');
    // October 2026 starts on a Thursday: the grid starts on Mon Sep 28.
    expect(text(cells(el)[0])).toBe('28');
  });
});

describe('CalendarComponent – week view', () => {
  const activeRows = (el: HTMLElement) => {
    const table = el.querySelector('td.calendar-cell[tappable]')!.closest('table')!;
    return Array.from(table.querySelectorAll('tbody tr')).map((tr) => Array.from(tr.querySelectorAll<HTMLElement>('td.calendar-cell')));
  };
  const activeSlide = (el: HTMLElement) => el.querySelector('td.calendar-cell[tappable]')!.closest('.swiper-slide')!;

  it('renders the week starting on the configured weekday', async () => {
    const { el, host } = await render({ mode: 'week' });

    const headers = Array.from(activeSlide(el).querySelectorAll('th.weekview-header')).map(text);
    expect(headers).toEqual(['Mon 23', 'Tue 24', 'Wed 25', 'Thu 26', 'Fri 27', 'Sat 28', 'Sun 29']);
    expect(activeRows(el)).toHaveLength(24);
    expect(host.titles.at(-1)).toBe('November 2026, Week 48');
  });

  it('places timed and all-day events', async () => {
    const { el } = await render({
      mode: 'week',
      events: [
        timed('Meeting', new Date(2026, 10, 26, 10), new Date(2026, 10, 26, 11)),
        allDay('Holiday', 2026, 10, 24),
      ],
    });

    const rows = activeRows(el);
    expect(text(rows[10][3].querySelector('.calendar-event'))).toBe('Meeting');
    expect(rows.flat().filter((cell) => cell.querySelector('.calendar-event'))).toHaveLength(1);

    const allDayCells = Array.from(activeSlide(el).querySelectorAll('.weekview-allday-content-table td.calendar-cell'));
    expect(allDayCells.map((cell) => text(cell.querySelector('.calendar-event')))).toEqual(['', 'Holiday', '', '', '', '', '']);
  });

  it('splits overlapping events side by side', async () => {
    const { el } = await render({
      mode: 'week',
      events: [
        timed('A', new Date(2026, 10, 27, 14), new Date(2026, 10, 27, 16)),
        timed('B', new Date(2026, 10, 27, 15), new Date(2026, 10, 27, 17)),
      ],
    });

    const rendered = Array.from(activeSlide(el).querySelectorAll<HTMLElement>('.weekview-normal-event-table .calendar-event'));
    expect(rendered.map(text)).toEqual(['A', 'B']);
    expect(rendered.map((e) => e.style.width)).toEqual(['50%', '50%']);
    expect(rendered.map((e) => e.style.left)).toEqual(['0%', '50%']);
  });

  it('selects an event with the mouse or the keyboard', async () => {
    const meeting = timed('Meeting', new Date(2026, 10, 26, 10), new Date(2026, 10, 26, 11));
    const { el, host, fixture } = await render({ mode: 'week', events: [meeting] });
    const block = activeSlide(el).querySelector<HTMLElement>('.weekview-normal-event-table .calendar-event')!;

    expect(block.getAttribute('role')).toBe('button');
    expect(block.tabIndex).toBe(0);
    block.click();
    block.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    block.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    await settle(fixture);

    expect(host.eventsSelected).toEqual([meeting, meeting, meeting]);
  });

  it('emits the selected slot and the selected day header', async () => {
    const meeting = timed('Meeting', new Date(2026, 10, 26, 10), new Date(2026, 10, 26, 11));
    const holiday = allDay('Holiday', 2026, 10, 26);
    const { el, host, fixture } = await render({ mode: 'week', events: [meeting, holiday] });

    activeRows(el)[10][3].click();
    await settle(fixture);
    const slot = host.timesSelected.at(-1)!;
    expect(slot.selectedTime).toEqual(new Date(2026, 10, 26, 10));
    expect(slot.events).toEqual([meeting]);

    // The day header only reports the all-day events of that day.
    (activeSlide(el).querySelectorAll<HTMLElement>('th.weekview-header')[3]).click();
    await settle(fixture);
    expect(host.dayHeadersSelected.at(-1)!.selectedTime.toDateString()).toBe(new Date(2026, 10, 26).toDateString());
    expect(host.dayHeadersSelected.at(-1)!.events).toEqual([holiday]);
  });

  it('slideNext moves one week', async () => {
    const { el, host, fixture } = await render({
      mode: 'week',
      events: [timed('Next week', new Date(2026, 11, 2, 9), new Date(2026, 11, 2, 10))],
    });

    host.calendar().slideNext();
    await settle(fixture);

    // The title uses the month of the first day of the week (Mon Nov 30).
    expect(host.titles.at(-1)).toBe('November 2026, Week 49');
    expect(host.currentDates.at(-1)!.toDateString()).toBe(new Date(2026, 11, 3).toDateString());
    const headers = Array.from(activeSlide(el).querySelectorAll('th.weekview-header')).map(text);
    expect(headers[0]).toBe('Mon 30');
    expect(text(activeRows(el)[9][2].querySelector('.calendar-event'))).toBe('Next week');
  });
});

describe('CalendarComponent – day view', () => {
  const activeRows = (el: HTMLElement) => {
    const table = el.querySelector('td.calendar-cell[tappable]')!.closest('table')!;
    return Array.from(table.querySelectorAll('tbody tr'));
  };
  const activeSlide = (el: HTMLElement) => el.querySelector('td.calendar-cell[tappable]')!.closest('.swiper-slide')!;

  it('renders the day with its events', async () => {
    const { el, host } = await render({
      mode: 'day',
      events: [
        timed('Standup', new Date(2026, 10, 26, 9), new Date(2026, 10, 26, 10)),
        timed('Other day', new Date(2026, 10, 27, 9), new Date(2026, 10, 27, 10)),
        allDay('Holiday', 2026, 10, 26),
      ],
    });

    const rows = activeRows(el);
    expect(rows).toHaveLength(24);
    expect(host.titles.at(-1)).toBe('November 26, 2026');
    expect(text(rows[9].querySelector('.calendar-event'))).toBe('Standup');
    expect(rows.filter((row) => row.querySelector('.calendar-event'))).toHaveLength(1);
    expect(Array.from(activeSlide(el).querySelectorAll('.dayview-allday-content-table .calendar-event')).map(text)).toEqual(['Holiday']);
  });

  it('honours startHour / endHour', async () => {
    const { el } = await render({ mode: 'day', startHour: 8, endHour: 18 });

    const rows = activeRows(el);
    expect(rows).toHaveLength(10);
    expect(text(rows[0].querySelector('.calendar-hour-column'))).toBe('8AM');
  });

  it('emits the selected slot', async () => {
    const { el, host, fixture } = await render({ mode: 'day' });

    activeRows(el)[15].querySelector<HTMLElement>('td.calendar-cell[tappable]')!.click();
    await settle(fixture);

    expect(host.timesSelected.at(-1)!.selectedTime).toEqual(new Date(2026, 10, 26, 15));
  });

  it('slideNext moves one day', async () => {
    const { el, host, fixture } = await render({
      mode: 'day',
      events: [timed('Tomorrow', new Date(2026, 10, 27, 14), new Date(2026, 10, 27, 15))],
    });

    host.calendar().slideNext();
    await settle(fixture);

    expect(host.titles.at(-1)).toBe('November 27, 2026');
    expect(text(activeRows(el)[14].querySelector('.calendar-event'))).toBe('Tomorrow');
  });
});

describe('CalendarComponent – consumer without output listeners', () => {
  async function renderSilent(mode: CalendarMode) {
    TestBed.configureTestingModule({ imports: [SilentHostComponent] });
    const fixture = TestBed.createComponent(SilentHostComponent);
    fixture.componentInstance.mode.set(mode);
    if (zoneLoaded) fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  async function slideNextAndSettle(fixture: ComponentFixture<SilentHostComponent>) {
    fixture.componentInstance.calendar().slideNext();
    if (zoneLoaded) fixture.detectChanges();
    await fixture.whenStable();
  }

  const activeSlide = (el: HTMLElement) => el.querySelector('td.calendar-cell[tappable]')!.closest('.swiper-slide')!;

  it('month view renders the next month after slideNext', async () => {
    const { el, fixture } = await renderSilent('month');

    await slideNextAndSettle(fixture);

    const cells = el.querySelectorAll('table.monthview-datetable td[tappable]');
    expect(text(cells[0])).toBe('30');
  });

  it('week view renders the next week after slideNext', async () => {
    const { el, fixture } = await renderSilent('week');

    await slideNextAndSettle(fixture);

    expect(text(activeSlide(el).querySelector('th.weekview-header'))).toBe('Mon 30');
  });

  it('day view renders the next day after slideNext', async () => {
    const { el, fixture } = await renderSilent('day');
    const before = activeSlide(el);

    await slideNextAndSettle(fixture);

    expect(activeSlide(el)).not.toBe(before);
  });
});

/** A consumer providing its own month cell template, which reads the consumer's own state. */
@Component({
  imports: [CalendarComponent],
  template: `
    <ng-template #cell let-view="view" let-row="row" let-col="col">{{ prefix() }}{{ view.dates[row * 7 + col].label }}</ng-template>
    <calendar [currentDate]="currentDate" [startingDayMonth]="1" [sliderOptions]="sliderOptions" [monthviewDisplayEventTemplate]="cell"></calendar>
  `,
})
class TemplateHostComponent {
  readonly prefix = signal('a');
  readonly currentDate = new Date(2026, 10, 26, 12);
  readonly sliderOptions = { speed: 0 };
}

/** A consumer using two-way binding on currentDate. */
@Component({
  imports: [CalendarComponent],
  template: `<calendar [(currentDate)]="date" [startingDayMonth]="1" [sliderOptions]="sliderOptions"></calendar>`,
})
class TwoWayHostComponent {
  readonly calendar = viewChild.required(CalendarComponent);
  readonly date = signal<Date | null | undefined>(new Date(2026, 10, 26, 12));
  readonly sliderOptions = { speed: 0 };
}

describe('CalendarComponent – changes after the first render', () => {
  const monthCells = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLElement>('table.monthview-datetable td[tappable]'));
  const withEvent = (el: HTMLElement) => monthCells(el).filter((cell) => cell.classList.contains('monthview-primary-with-event')).map(text);

  async function stabilize(fixture: ComponentFixture<unknown>) {
    if (zoneLoaded) fixture.detectChanges();
    await fixture.whenStable();
  }

  it('shows the events of a new event source', async () => {
    const { el, host, fixture } = await render();
    expect(withEvent(el)).toEqual([]);

    host.events.set([timed('Meeting', new Date(2026, 10, 17, 10), new Date(2026, 10, 17, 11))]);
    await settle(fixture);

    expect(withEvent(el)).toEqual(['17']);
  });

  it('loadEvents() picks up an event source mutated in place', async () => {
    const { el, host, fixture } = await render({ events: [] });

    host.events().push(timed('Meeting', new Date(2026, 10, 18, 10), new Date(2026, 10, 18, 11)));
    host.calendar().loadEvents();
    await settle(fixture);

    expect(withEvent(el)).toEqual(['18']);
  });

  it('rebuilds the hour grid when startHour / endHour change', async () => {
    const { el, host, fixture } = await render({ mode: 'day' });

    host.startHour.set(8);
    host.endHour.set(12);
    await settle(fixture);

    const rows = Array.from(el.querySelector('td.calendar-cell[tappable]')!.closest('table')!.querySelectorAll('tbody tr'));
    expect(rows.map((row) => text(row.querySelector('.calendar-hour-column')))).toEqual(['8AM', '9AM', '10AM', '11AM']);
  });

  it('refreshes a custom template when the consumer state it reads changes', async () => {
    TestBed.configureTestingModule({ imports: [TemplateHostComponent] });
    const fixture = TestBed.createComponent(TemplateHostComponent);
    const el = fixture.nativeElement as HTMLElement;
    await stabilize(fixture);
    expect(text(monthCells(el)[0])).toBe('a26');

    fixture.componentInstance.prefix.set('b');
    await stabilize(fixture);

    expect(text(monthCells(el)[0])).toBe('b26');
  });

  it('supports two-way binding on currentDate', async () => {
    TestBed.configureTestingModule({ imports: [TwoWayHostComponent] });
    const fixture = TestBed.createComponent(TwoWayHostComponent);
    const host = fixture.componentInstance;
    const el = fixture.nativeElement as HTMLElement;
    await stabilize(fixture);

    host.calendar().slideNext();
    await stabilize(fixture);
    expect(host.date()!.toDateString()).toBe(new Date(2026, 11, 26).toDateString());

    host.date.set(new Date(2027, 1, 15, 12));
    await stabilize(fixture);
    // Feb 1st 2027 is a Monday, so the grid starts on it.
    expect(text(monthCells(el)[0])).toBe('1');
  });
});

/** Day view with categories, to check how background events spread across category columns. */
@Component({
  imports: [CalendarComponent],
  template: `
    <calendar calendarMode="day" [currentDate]="currentDate" [eventSource]="events" [sliderOptions]="sliderOptions"
      [dayviewShowCategoryView]="true" [dayviewCategorySource]="categories"></calendar>
  `,
})
class CategoryHostComponent {
  readonly currentDate = new Date(2026, 10, 26, 12);
  readonly sliderOptions = { speed: 0 };
  readonly categories = new Set(['Alice', 'Bob']);
  readonly events: IEvent[] = [
    { title: 'Office hours', startTime: new Date(2026, 10, 26, 9), endTime: new Date(2026, 10, 26, 17), allDay: false, background: true },
    { title: 'Bob on call', startTime: new Date(2026, 10, 26, 18), endTime: new Date(2026, 10, 26, 22), allDay: false, background: true, category: 'Bob' },
  ];
}

describe('CalendarComponent – background events', () => {
  const background = (event: IEvent): IEvent => ({ ...event, background: true });
  const activeRows = (el: HTMLElement) => {
    const table = el.querySelector('td.calendar-cell[tappable]')!.closest('table')!;
    return Array.from(table.querySelectorAll('tbody tr')).map((tr) => Array.from(tr.querySelectorAll<HTMLElement>('td.calendar-cell')));
  };
  const activeSlide = (el: HTMLElement) => el.querySelector('td.calendar-cell[tappable]')!.closest('.swiper-slide')!;
  const backgroundBlocks = (cell: Element) => Array.from(cell.querySelectorAll<HTMLElement>('.calendar-background-event'));

  it('week view draws them full width behind the events, without narrowing them', async () => {
    const work = background(timed('Working hours', new Date(2026, 10, 26, 9), new Date(2026, 10, 26, 17)));
    const meeting = timed('Meeting', new Date(2026, 10, 26, 10), new Date(2026, 10, 26, 11));
    const { el } = await render({ mode: 'week', events: [work, meeting] });

    const rows = activeRows(el);
    const [block] = backgroundBlocks(rows[9][3]);
    expect(text(block)).toBe(''); // the default template shows no title
    expect(block.style.height).toBe(`${8 * 37}px`);
    expect(backgroundBlocks(activeSlide(el))).toHaveLength(1);

    const event = rows[10][3].querySelector<HTMLElement>('.calendar-event')!;
    expect(text(event)).toBe('Meeting');
    expect(event.style.width).toBe('100%');
  });

  it('the default template takes its color from event.color', async () => {
    const work = background(timed('Working hours', new Date(2026, 10, 26, 9), new Date(2026, 10, 26, 17)));
    const onCall = { ...background(timed('On call', new Date(2026, 10, 27, 9), new Date(2026, 10, 27, 17))), color: '#2ea043' };
    const { el } = await render({ mode: 'week', events: [work, onCall] });

    const inner = (cell: Element) => cell.querySelector<HTMLElement>('.calendar-background-event-inner')!;
    const rows = activeRows(el);
    expect(inner(rows[9][3]).style.getPropertyValue('--calendar-background-event-color')).toBe(''); // CSS default
    expect(inner(rows[9][4]).style.getPropertyValue('--calendar-background-event-color')).toBe('#2ea043');
  });

  it('week view reports them on slot selection, apart from the events', async () => {
    const work = background(timed('Working hours', new Date(2026, 10, 26, 9), new Date(2026, 10, 26, 17)));
    const { el, host, fixture } = await render({ mode: 'week', events: [work] });

    activeRows(el)[12][3].click();
    await settle(fixture);
    expect(host.timesSelected.at(-1)!.events).toEqual([]);
    expect(host.timesSelected.at(-1)!.backgroundEvents).toEqual([work]);

    activeRows(el)[18][3].click();
    await settle(fixture);
    expect(host.timesSelected.at(-1)!.backgroundEvents).toEqual([]);
  });

  it('an all-day background event shades the whole day column, not the all-day row', async () => {
    const onCall = background(allDay('On call', 2026, 10, 24));
    const { el } = await render({ mode: 'week', events: [onCall] });

    const [block] = backgroundBlocks(activeRows(el)[0][1]);
    expect(block.style.height).toBe(`${24 * 37}px`);
    expect(activeSlide(el).querySelectorAll('.weekview-allday-content-table .calendar-event')).toHaveLength(0);
    expect(activeSlide(el).querySelectorAll('th.weekview-header')[1].classList).not.toContain('weekview-with-event');
  });

  it('day view draws them and reports them on slot selection', async () => {
    const work = background(timed('Working hours', new Date(2026, 10, 26, 9), new Date(2026, 10, 26, 12, 30)));
    const { el, host, fixture } = await render({ mode: 'day', events: [work] });

    const cells = Array.from(activeSlide(el).querySelectorAll<HTMLElement>('td.calendar-cell[tappable]'));
    const [block] = backgroundBlocks(cells[9]);
    expect(block.style.height).toBe(`${4 * 37}px`);

    cells[11].click();
    await settle(fixture);
    expect(host.timesSelected.at(-1)!.backgroundEvents).toEqual([work]);
  });

  it('day category view shows uncategorized ones in every column, the others in their own', async () => {
    TestBed.configureTestingModule({ imports: [CategoryHostComponent] });
    const fixture = TestBed.createComponent(CategoryHostComponent);
    const el = fixture.nativeElement as HTMLElement;
    if (zoneLoaded) fixture.detectChanges();
    await fixture.whenStable();

    // The default template has no text: blocks are told apart by their height (9-17h vs 18-22h).
    const heights = (cell: Element) => backgroundBlocks(cell).map((block) => block.style.height);
    const rows = activeRows(el);
    expect(rows[9].map(heights)).toEqual([[`${8 * 37}px`], [`${8 * 37}px`]]);
    expect(rows[18].map(heights)).toEqual([[], [`${4 * 37}px`]]);
  });

  it('month view ignores them', async () => {
    const { el } = await render({ events: [background(timed('Working hours', new Date(2026, 10, 17, 9), new Date(2026, 10, 17, 17)))] });

    expect(el.querySelectorAll('td.monthview-primary-with-event, td.monthview-secondary-with-event')).toHaveLength(0);
  });
});

describe('CalendarComponent – events hidden in week and day views', () => {
  const hidden = (event: IEvent): IEvent => ({ ...event, hideInWeekAndDay: true });
  const activeSlide = (el: HTMLElement) => el.querySelector('td.calendar-cell[tappable]')!.closest('.swiper-slide')!;
  const activeCells = (el: HTMLElement) => {
    const table = el.querySelector('td.calendar-cell[tappable]')!.closest('table')!;
    return Array.from(table.querySelectorAll('tbody tr')).map((tr) => Array.from(tr.querySelectorAll<HTMLElement>('td.calendar-cell')));
  };

  it('month view still shows them', async () => {
    const meeting = hidden(timed('Meeting', new Date(2026, 10, 17, 10), new Date(2026, 10, 17, 11)));
    const { el, host, fixture } = await render({ events: [meeting] });

    const cell = Array.from(el.querySelectorAll<HTMLElement>('td.monthview-primary-with-event'));
    expect(cell).toHaveLength(1);
    cell[0].click();
    await settle(fixture);
    expect(host.timesSelected.at(-1)!.events).toEqual([meeting]);
  });

  it('week view neither draws nor reports them', async () => {
    const meeting = hidden(timed('Meeting', new Date(2026, 10, 26, 10), new Date(2026, 10, 26, 11)));
    const holiday = hidden(allDay('Holiday', 2026, 10, 24));
    const work = hidden({ ...timed('Working hours', new Date(2026, 10, 26, 9), new Date(2026, 10, 26, 17)), background: true });
    const visible = timed('Visible', new Date(2026, 10, 27, 10), new Date(2026, 10, 27, 11));
    const { el, host, fixture } = await render({ mode: 'week', events: [meeting, holiday, work, visible] });

    const slide = activeSlide(el);
    expect(Array.from(slide.querySelectorAll('.calendar-event')).map(text)).toEqual(['Visible']);
    expect(slide.querySelectorAll('.calendar-background-event')).toHaveLength(0);
    const marked = Array.from(slide.querySelectorAll('th.weekview-header')).map((th) => th.classList.contains('weekview-with-event'));
    expect(marked).toEqual([false, false, false, false, true, false, false]);

    activeCells(el)[10][3].click();
    await settle(fixture);
    expect(host.timesSelected.at(-1)!.events).toEqual([]);
    expect(host.timesSelected.at(-1)!.backgroundEvents).toEqual([]);
  });

  it('day view neither draws nor reports them', async () => {
    const standup = hidden(timed('Standup', new Date(2026, 10, 26, 9), new Date(2026, 10, 26, 10)));
    const holiday = hidden(allDay('Holiday', 2026, 10, 26));
    const work = hidden({ ...timed('Working hours', new Date(2026, 10, 26, 9), new Date(2026, 10, 26, 17)), background: true });
    const { el, host, fixture } = await render({ mode: 'day', events: [standup, holiday, work] });

    const slide = activeSlide(el);
    expect(slide.querySelectorAll('.calendar-event')).toHaveLength(0);
    expect(slide.querySelectorAll('.calendar-background-event')).toHaveLength(0);

    activeCells(el)[9][0].click();
    await settle(fixture);
    expect(host.timesSelected.at(-1)!.events).toEqual([]);
    expect(host.timesSelected.at(-1)!.backgroundEvents).toEqual([]);
  });
});
