import { TemplateRef } from '@angular/core';

export interface IEvent  {
    allDay: boolean;
    endTime: Date;
    startTime: Date;
    title: string;
    category?: string;
}

export interface IRange {
    startTime: Date;
    endTime: Date;
}

export interface IDayView {
    allDayEvents: IDisplayAllDayEvent[];
    rows: IDayViewRow[];
    categorizedAllDayEventsMap: Map<string, IDisplayAllDayEvent[]>;
}

/**
 * should be renamed to IDayViewCell since row could be vertically sliced into pieces of categories
 */
export interface IDayViewRow {
    events: IDisplayEvent[];
    eventsGroupByCategory?: Map<string, IDisplayEvent[]>;
    time: Date;
}

export interface IMonthView {
    dates: IMonthViewRow[];
    dayHeaders: string[];
}

export interface IMonthViewRow {
    current?: boolean;
    date: Date;
    events: IEvent[];
    hasEvent?: boolean;
    label: string;
    secondary: boolean;
    selected?: boolean;
    disabled: boolean;
}

export interface IWeekView {
    dates: IWeekViewDateRow[];
    rows: IWeekViewRow[][];
}

export interface IWeekViewDateRow {
    current?: boolean;
    date: Date;
    events: IDisplayEvent[];
    hasEvent?: boolean;
    selected?: boolean;
    dayHeader: string;
}

export interface IWeekViewRow {
    events: IDisplayEvent[];
    time: Date;
}

export interface IDisplayEvent {
    endIndex: number;
    endOffset: number;
    event: IEvent;
    startIndex: number;
    startOffset: number;
    overlapNumber?: number;
    position: number;
}

export interface IDisplayWeekViewHeader {
    viewDate: IWeekViewDateRow;
}

export interface IDisplayAllDayEvent {
    event: IEvent;
}

/** Data of one of the three slides of a view. */
export type IView = IMonthView | IWeekView | IDayView;

export interface ITimeSelected {
    events: IEvent[];
    selectedTime: Date;
    disabled: boolean;
    category?: string;
}

/** Context of `monthviewDisplayEventTemplate`: the cell is `view.dates[row * 7 + col]`. */
export interface IMonthViewDisplayEventTemplateContext {
    view: IMonthView;
    row: number;
    col: number;
}

/** Context of `monthviewEventDetailTemplate`, the list below the month grid. */
export interface IMonthViewEventDetailTemplateContext {
    showEventDetail: boolean;
    selectedDate?: IMonthViewRow;
    noEventsLabel: string;
}

/** Context of `weekviewNormalEventTemplate` / `dayviewNormalEventTemplate`. */
export interface IDisplayEventTemplateContext {
    displayEvent: IDisplayEvent;
}

/** Context of `weekviewAllDayEventTemplate` / `dayviewAllDayEventTemplate`. */
export interface IDisplayAllDayEventTemplateContext {
    displayEvent: IDisplayAllDayEvent;
}

export interface IWeekViewAllDayEventSectionTemplateContext {
    day: IWeekViewDateRow;
    eventTemplate?: TemplateRef<IDisplayAllDayEventTemplateContext>;
}

export interface IWeekViewNormalEventSectionTemplateContext {
    tm: IWeekViewRow;
    eventTemplate?: TemplateRef<IDisplayEventTemplateContext>;
    hourParts?: number;
}

export interface IDayViewAllDayEventSectionTemplateContext {
    allDayEvents: IDisplayAllDayEvent[];
    eventTemplate?: TemplateRef<IDisplayAllDayEventTemplateContext>;
}

export interface IDayViewNormalEventSectionTemplateContext {
    tm: IDayViewRow;
    eventTemplate?: TemplateRef<IDisplayEventTemplateContext>;
    hourParts?: number;
    category?: string;
}

export interface IDayViewCategoryItemTemplateContext {
    category: string;
}

export interface IDateFormatter {
    formatMonthViewDay?: (date: Date) => string;
    formatMonthViewDayHeader?: (date: Date) => string;
    formatMonthViewTitle?: (date: Date) => string;
    formatWeekViewDayHeader?: (date: Date) => string;
    formatWeekViewTitle?: (date: Date) => string;
    formatWeekViewHourColumn?: (date: Date) => string;
    formatDayViewTitle?: (date: Date) => string;
    formatDayViewHourColumn?: (date: Date) => string;
}

export type CalendarMode = 'day' | 'month' | 'week';

export type QueryMode = 'local' | 'remote';

export enum Step {
    QuarterHour = 15,
    HalfHour = 30,
    Hour = 60,
}
