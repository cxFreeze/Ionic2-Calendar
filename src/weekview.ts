import { formatDate, NgClass, NgTemplateOutlet } from '@angular/common';
import {
    Component,
    DestroyRef,
    ElementRef,
    OnInit,
    TemplateRef,
    afterNextRender,
    ViewEncapsulation,
    computed,
    effect,
    inject,
    input,
    output,
    signal,
    viewChild
} from '@angular/core';
import { Swiper } from 'swiper';
import { SwiperOptions } from 'swiper/types';

import type {
    IDateFormatter,
    IDisplayAllDayEventTemplateContext,
    IDisplayEvent,
    IDisplayEventTemplateContext,
    IDisplayWeekViewHeader,
    IEvent,
    IRange,
    ITimeSelected,
    IWeekView,
    IWeekViewAllDayEventSectionTemplateContext,
    IWeekViewDateRow,
    IWeekViewNormalEventSectionTemplateContext,
    IWeekViewRow,
    QueryMode
} from './calendar.interface';
import { CalendarService } from './calendar.service';
import {
    ONE_DAY,
    ONE_HOUR,
    SLIDE_COUNT,
    backgroundEventsBetween,
    buildAdjacentViews,
    calculatePosition,
    compareEventByStartOffset,
    dayDifference,
    getAdjacentCalendarDate,
    localTimeSpan,
    onChanges,
    placeEvents,
    replaceAt,
    toMidnightRange
} from './calendar.utils';
import { InitPositionScrollComponent } from './init-position-scroll';

/** Settings of the hour grid shared by the week and day views. */
export interface TimeGridOptions {
    startHour: number;
    endHour: number;
    /** Rows per hour (60 / timeInterval). */
    hourSegments: number;
    /** Sub-parts of a row used to position events (step). */
    hourParts: number;
    rtl: boolean;
}

/** The week starting on `startingDay` that contains `currentDate`, from noon to noon. */
export function getWeekRange(currentDate: Date, startingDay: number): IRange {
    const year = currentDate.getFullYear(),
        month = currentDate.getMonth(),
        date = currentDate.getDate();
    let difference = currentDate.getDay() - startingDay;
    if (difference < 0) {
        difference += 7;
    }
    // set hour to 12 to avoid DST problem
    return {
        startTime: new Date(year, month, date - difference, 12, 0, 0),
        endTime: new Date(year, month, date - difference + 7, 12, 0, 0)
    };
}

function createDateObjects(startTime: Date, startHour: number, endHour: number, timeInterval: number): IWeekViewRow[][] {
    const times: IWeekViewRow[][] = [],
        currentDate = startTime.getDate();
    let hourStep: number,
        minStep: number;

    if (timeInterval < 1) {
        hourStep = Math.floor(1 / timeInterval);
        minStep = 60;
    } else {
        hourStep = 1;
        minStep = Math.floor(60 / timeInterval);
    }

    for (let hour = startHour; hour < endHour; hour += hourStep) {
        for (let interval = 0; interval < 60; interval += minStep) {
            const row: IWeekViewRow[] = [];
            for (let day = 0; day < 7; day += 1) {
                const time = new Date(startTime.getTime());
                time.setHours(hour, interval);
                time.setDate(currentDate + day);
                row.push({ events: [], backgroundEvents: [], time });
            }
            times.push(row);
        }
    }
    return times;
}

/**
 * A copy of `view` holding the events of `eventSource` that overlap `range`: all-day events on the
 * day headers, timed events in the hour cells where they start, with their column and width.
 */
export function fillWeekView(view: IWeekView, eventSource: readonly IEvent[] | undefined, range: IRange, options: TimeGridOptions): IWeekView {
    const { startHour, endHour, hourSegments, hourParts, rtl } = options,
        hourRange = (endHour - startHour) * hourSegments,
        rows: IWeekViewRow[][] = view.rows.map(row => row.map(cell => ({ ...cell, events: [], backgroundEvents: [] }))),
        dates: IWeekViewDateRow[] = view.dates.map(date => ({ ...date, events: [], hasEvent: false })),
        startTime = range.startTime,
        endTime = range.endTime,
        utcStartTime = Date.UTC(startTime.getFullYear(), startTime.getMonth(), startTime.getDate()),
        utcEndTime = Date.UTC(endTime.getFullYear(), endTime.getMonth(), endTime.getDate()),
        // add allday eps
        eps = 0.016,
        rangeStartRowIndex = startHour * hourSegments,
        rangeEndRowIndex = endHour * hourSegments,
        allRows = 24 * hourSegments;
    let allDayEventInRange = false,
        normalEventInRange = false;

    for (const event of eventSource ?? []) {
        if (event.hideInWeekAndDay) {
            continue;
        }
        const background = !!event.background,
            // An all-day background event shades whole days: it is laid out like a timed event.
            allDay = event.allDay && !background,
            { startTime: eventStartTime, endTime: eventEndTime } = background ? localTimeSpan(event) : event;

        let eventUTCStartTime: number,
            eventUTCEndTime: number;

        if (allDay) {
            eventUTCStartTime = eventStartTime.getTime();
            eventUTCEndTime = eventEndTime.getTime();
        } else {
            eventUTCStartTime = Date.UTC(eventStartTime.getFullYear(), eventStartTime.getMonth(), eventStartTime.getDate());
            eventUTCEndTime = Date.UTC(eventEndTime.getFullYear(), eventEndTime.getMonth(), eventEndTime.getDate() + 1);
        }

        if (eventUTCEndTime <= utcStartTime || eventUTCStartTime >= utcEndTime || eventStartTime >= eventEndTime) {
            continue;
        }

        if (allDay) {
            allDayEventInRange = true;

            const allDayStartIndex = eventUTCStartTime <= utcStartTime ? 0 : Math.round((eventUTCStartTime - utcStartTime) / ONE_DAY),
                allDayEndIndex = Math.round((Math.min(eventUTCEndTime, utcEndTime) - utcStartTime) / ONE_DAY);

            dates[allDayStartIndex].events.push({
                event,
                startIndex: allDayStartIndex,
                endIndex: allDayEndIndex,
                startOffset: 0,
                endOffset: 0,
                position: 0
            });
            dates[allDayStartIndex].hasEvent = true;
        } else {
            normalEventInRange ||= !background;

            let timeDifferenceStart: number;
            if (eventUTCStartTime < utcStartTime) {
                timeDifferenceStart = 0;
            } else {
                timeDifferenceStart = (eventUTCStartTime - utcStartTime) / ONE_HOUR * hourSegments + (eventStartTime.getHours() + eventStartTime.getMinutes() / 60) * hourSegments;
            }

            let timeDifferenceEnd: number;
            if (eventUTCEndTime > utcEndTime) {
                timeDifferenceEnd = (utcEndTime - utcStartTime) / ONE_HOUR * hourSegments;
            } else {
                timeDifferenceEnd = (eventUTCEndTime - ONE_DAY - utcStartTime) / ONE_HOUR * hourSegments + (eventEndTime.getHours() + eventEndTime.getMinutes() / 60) * hourSegments;
            }

            const startIndex = Math.floor(timeDifferenceStart),
                endIndex = Math.ceil(timeDifferenceEnd - eps);
            let startRowIndex = startIndex % allRows,
                dayIndex = Math.floor(startIndex / allRows),
                endOfDay = dayIndex * allRows,
                startOffset = 0,
                endOffset = 0;

            if (hourParts !== 1) {
                if (startRowIndex < rangeStartRowIndex) {
                    startOffset = 0;
                } else {
                    startOffset = Math.floor((timeDifferenceStart - startIndex) * hourParts);
                }
            }

            do {
                endOfDay += allRows;
                let endRowIndex: number;
                if (endOfDay < endIndex) {
                    endRowIndex = allRows;
                } else {
                    if (endOfDay === endIndex) {
                        endRowIndex = allRows;
                    } else {
                        endRowIndex = endIndex % allRows;
                    }
                    if (hourParts !== 1) {
                        if (endRowIndex > rangeEndRowIndex) {
                            endOffset = 0;
                        } else {
                            endOffset = Math.floor((endIndex - timeDifferenceEnd) * hourParts);
                        }
                    }
                }
                if (startRowIndex < rangeStartRowIndex) {
                    startRowIndex = 0;
                } else {
                    startRowIndex -= rangeStartRowIndex;
                }
                if (endRowIndex > rangeEndRowIndex) {
                    endRowIndex = rangeEndRowIndex;
                }
                endRowIndex -= rangeStartRowIndex;

                if (startRowIndex < endRowIndex) {
                    const displayEvent: IDisplayEvent = {
                        event,
                        startIndex: startRowIndex,
                        endIndex: endRowIndex,
                        startOffset,
                        endOffset,
                        position: 0
                    };
                    if (background) {
                        // Full width behind the other events: kept out of the overlap layout.
                        displayEvent.overlapNumber = 1;
                        rows[startRowIndex][dayIndex].backgroundEvents.push(displayEvent);
                    } else {
                        rows[startRowIndex][dayIndex].events.push(displayEvent);
                        dates[dayIndex].hasEvent = true;
                    }
                }
                startRowIndex = 0;
                startOffset = 0;
                dayIndex += 1;
            } while (endOfDay < endIndex);
        }
    }

    if (normalEventInRange) {
        for (let day = 0; day < 7; day += 1) {
            let orderedEvents: IDisplayEvent[] = [];
            for (let hour = 0; hour < hourRange; hour += 1) {
                rows[hour][day].events.sort(compareEventByStartOffset);
                orderedEvents = orderedEvents.concat(rows[hour][day].events);
            }
            if (orderedEvents.length > 0) {
                placeEvents(orderedEvents, hourRange, hourParts, rtl);
            }
        }
    }

    if (allDayEventInRange) {
        const orderedAllDayEvents = dates.flatMap(date => date.events);
        if (orderedAllDayEvents.length > 0) {
            calculatePosition(orderedAllDayEvents, hourParts, rtl);
        }
    }

    return { ...view, rows, dates };
}

@Component({
    selector: 'weekview',
    imports: [NgClass, NgTemplateOutlet, InitPositionScrollComponent],
    templateUrl: './weekview.html',
    styleUrls: ['./weekview.css'],
    encapsulation: ViewEncapsulation.None,
    host: { class: 'weekview' }
})
export class WeekViewComponent implements OnInit {
    private readonly calendarService = inject(CalendarService);
    private readonly elm = inject<ElementRef<HTMLElement>>(ElementRef);
    private readonly swiperElement = viewChild.required<ElementRef<HTMLElement>>('weekViewSwiper');
    private slider?: Swiper;

    readonly weekviewHeaderTemplate = input.required<TemplateRef<IDisplayWeekViewHeader>>();
    readonly weekviewAllDayEventTemplate = input.required<TemplateRef<IDisplayAllDayEventTemplateContext>>();
    readonly weekviewNormalEventTemplate = input.required<TemplateRef<IDisplayEventTemplateContext>>();
    readonly weekviewBackgroundEventTemplate = input.required<TemplateRef<IDisplayEventTemplateContext>>();
    readonly weekviewAllDayEventSectionTemplate = input.required<TemplateRef<IWeekViewAllDayEventSectionTemplateContext>>();
    readonly weekviewNormalEventSectionTemplate = input.required<TemplateRef<IWeekViewNormalEventSectionTemplateContext>>();
    readonly weekviewInactiveAllDayEventSectionTemplate = input.required<TemplateRef<IWeekViewAllDayEventSectionTemplateContext>>();
    readonly weekviewInactiveNormalEventSectionTemplate = input.required<TemplateRef<IWeekViewNormalEventSectionTemplateContext>>();

    readonly formatWeekTitle = input<string>();
    readonly formatWeekViewDayHeader = input<string>();
    readonly formatHourColumn = input<string>();
    readonly startingDayWeek = input(0);
    readonly allDayLabel = input<string>();
    readonly hourParts = input.required<number>();
    readonly eventSource = input<IEvent[]>();
    readonly queryMode = input<QueryMode>('local');
    readonly autoSelect = input(true);
    readonly markDisabled = input<(date: Date) => boolean>();
    readonly locale = input.required<string>();
    readonly dateFormatter = input<IDateFormatter>();
    readonly dir = input('');
    readonly scrollToHour = input(0);
    readonly preserveScrollPosition = input(false);
    readonly lockSwipeToPrev = input(false);
    readonly lockSwipeToNext = input(false);
    readonly lockSwipes = input(false);
    readonly startHour = input.required<number>();
    readonly endHour = input.required<number>();
    readonly sliderOptions = input<SwiperOptions>();
    readonly hourSegments = input.required<number>();

    readonly onRangeChanged = output<IRange>();
    readonly onTimeSelected = output<ITimeSelected>();
    readonly onDayHeaderSelected = output<ITimeSelected>();
    readonly onTitleChanged = output<string>();

    readonly sliderIndexList = [0, 1, 2];
    /** The three slides of the Swiper loop; `views()[currentViewIndex()]` is the one displayed. */
    readonly views = signal<IWeekView[]>([]);
    readonly currentViewIndex = signal(0);
    readonly initScrollPosition = signal<number | undefined>(undefined);

    private range!: IRange;

    private readonly formatDayHeader = computed(() => {
        const custom = this.dateFormatter()?.formatWeekViewDayHeader;
        if (custom) {
            return custom;
        }
        const locale = this.locale(),
            format = this.formatWeekViewDayHeader() || 'mediumDate';
        return (date: Date) => formatDate(date, format, locale);
    });

    private readonly formatTitle = computed(() => {
        const custom = this.dateFormatter()?.formatWeekViewTitle;
        if (custom) {
            return custom;
        }
        const locale = this.locale(),
            format = this.formatWeekTitle() || 'mediumDate';
        return (date: Date) => formatDate(date, format, locale);
    });

    private readonly formatHourColumnLabel = computed(() => {
        const custom = this.dateFormatter()?.formatWeekViewHourColumn;
        if (custom) {
            return custom;
        }
        const locale = this.locale(),
            format = this.formatHourColumn() || 'mediumDate';
        return (date: Date) => formatDate(date, format, locale);
    });

    readonly hourColumnLabels = computed(() => {
        const rows = this.views()[0]?.rows ?? [],
            startHour = this.startHour(),
            format = this.formatHourColumnLabel();
        return rows.map((row, hour) => {
            const time = row[0].time;
            // handle edge case for DST
            if (hour === 0 && time.getHours() !== startHour) {
                const shifted = new Date(time);
                shifted.setDate(shifted.getDate() + 1);
                shifted.setHours(startHour);
                return format(shifted);
            }
            return format(time);
        });
    });

    constructor() {
        onChanges(() => this.calendarService.parentDate(), () => this.refreshView(0));
        onChanges(() => [this.startHour(), this.endHour(), this.hourSegments()], () => this.refreshView(0));
        onChanges(() => this.eventSource(), eventSource => {
            if (eventSource) {
                this.onDataLoaded();
            }
        });

        effect(() => {
            const allowSlidePrev = !this.lockSwipeToPrev(),
                allowSlideNext = !this.lockSwipeToNext(),
                allowTouchMove = !this.lockSwipes();
            if (this.slider) {
                this.slider.allowSlidePrev = allowSlidePrev;
                this.slider.allowSlideNext = allowSlideNext;
                this.slider.allowTouchMove = allowTouchMove;
            }
        });

        // Swiper needs the rendered DOM and a browser: afterNextRender never runs on the server.
        afterNextRender(() => this.initSlider());
        inject(DestroyRef).onDestroy(() => this.slider?.destroy(true, false));
    }

    ngOnInit() {
        this.refreshView(0);
    }

    private initSlider() {
        this.slider = new Swiper(this.swiperElement().nativeElement, {
            ...this.sliderOptions(),
            loop: true,
            allowSlidePrev: !this.lockSwipeToPrev(),
            allowSlideNext: !this.lockSwipeToNext(),
            allowTouchMove: !this.lockSwipes()
        });
        // The slide index identifies the view: relying on it rather than counting next/prev
        // transitions keeps the views in sync when Swiper reorders the slides of its loop.
        this.slider.on('transitionEnd', swiper => this.onSlideChanged(swiper.realIndex));

        if (this.dir() === 'rtl') {
            this.slider.changeLanguageDirection('rtl');
        }

        const scrollToHour = this.scrollToHour();
        if (scrollToHour > 0) {
            const hourColumns = this.elm.nativeElement
                .querySelector('.weekview-normal-event-container')
                ?.querySelectorAll<HTMLElement>('.calendar-hour-column');
            setTimeout(() => {
                const column = hourColumns?.[scrollToHour - this.startHour()];
                if (column) {
                    this.initScrollPosition.set(column.offsetTop);
                }
            }, 50);
        }
    }

    /** Navigation requested by `CalendarComponent.slideNext()` / `slidePrev()`. */
    slide(direction: number) {
        if (direction === 1) {
            this.slider?.slideNext();
        } else if (direction === -1) {
            this.slider?.slidePrev();
        }
    }

    /** `CalendarComponent.update()`: recompute the Swiper layout (e.g. after a container resize). */
    update() {
        this.slider?.update();
    }

    /** `CalendarComponent.loadEvents()`: the consumer mutated the event source in place. */
    loadEvents() {
        this.onDataLoaded();
    }

    private onSlideChanged(newViewIndex: number) {
        const currentViewIndex = this.currentViewIndex();
        if (newViewIndex === currentViewIndex) {
            return;
        }
        const direction = newViewIndex === (currentViewIndex + 1) % SLIDE_COUNT ? 1 : -1;
        this.currentViewIndex.set(newViewIndex);
        const adjacentDate = getAdjacentCalendarDate(this.calendarService.currentDate(), 'week', direction);
        this.calendarService.setCurrentDate(adjacentDate);
        this.refreshView(direction);
    }

    private getViewData(startTime: Date): IWeekView {
        const formatDayHeader = this.formatDayHeader(),
            current = new Date(startTime.getTime()),
            dates: IWeekViewDateRow[] = [];
        for (let i = 0; i < 7; i++) {
            const date = new Date(current.getTime());
            dates.push({ date, events: [], dayHeader: formatDayHeader(date) });
            current.setDate(current.getDate() + 1);
        }

        return {
            rows: createDateObjects(startTime, this.startHour(), this.endHour(), this.hourSegments()),
            dates
        };
    }

    private onDataLoaded() {
        const index = this.currentViewIndex(),
            view = fillWeekView(this.views()[index], this.eventSource(), this.range, {
                startHour: this.startHour(),
                endHour: this.endHour(),
                hourSegments: this.hourSegments(),
                hourParts: this.hourParts(),
                rtl: this.dir() === 'rtl'
            });

        this.views.update(views => replaceAt(views, index, view));

        const selectedDate = view.dates.find(date => date.selected);
        if (this.autoSelect() && selectedDate) {
            this.onTimeSelected.emit({
                selectedTime: selectedDate.date,
                events: selectedDate.events.map(e => e.event),
                disabled: this.markDisabled()?.(selectedDate.date) ?? false
            });
        }
    }

    /**
     * Rebuilds the slides around the current date: all of them (`direction` 0) or only the one now
     * ahead after a swipe. Then marks the selected and current days, emits the title and loads the
     * events of the new range (local mode) or asks the consumer for them (remote mode).
     */
    private refreshView(direction: number) {
        const currentDate = this.calendarService.currentDate(),
            startingDay = this.startingDayWeek(),
            index = this.currentViewIndex();

        this.range = getWeekRange(currentDate, startingDay);
        this.onTitleChanged.emit(this.getTitle());

        const views = buildAdjacentViews(this.views(), index, direction, offset => {
            const date = offset === 0 ? currentDate : getAdjacentCalendarDate(currentDate, 'week', offset);
            return this.getViewData(getWeekRange(date, startingDay).startTime);
        });
        views[index] = this.updateCurrentView(this.range.startTime, views[index]);
        this.views.set(views);

        if (this.queryMode() === 'local') {
            if (this.eventSource()) {
                this.onDataLoaded();
            }
        } else {
            this.onRangeChanged.emit(toMidnightRange(this.range));
        }
    }

    private getTitle(): string {
        const firstDayOfWeek = new Date(this.range.startTime.getTime());
        firstDayOfWeek.setHours(12, 0, 0, 0);
        return this.formatTitle()(firstDayOfWeek);
    }

    getHighlightClass(date: IWeekViewDateRow): string {
        const classes: string[] = [];
        if (date.hasEvent) {
            classes.push('weekview-with-event');
        }
        if (date.selected) {
            classes.push('weekview-selected');
        }
        if (date.current) {
            classes.push('weekview-current');
        }
        return classes.join(' ');
    }

    select(selectedTime: Date, events: IDisplayEvent[]) {
        const slotEnd = new Date(selectedTime.getTime() + ONE_HOUR / this.hourSegments());
        this.onTimeSelected.emit({
            selectedTime,
            events: events.map(e => e.event),
            backgroundEvents: backgroundEventsBetween(this.eventSource(), selectedTime, slotEnd),
            disabled: this.markDisabled()?.(selectedTime) ?? false
        });
    }

    /** A copy of `view` with today and the selected day (the current date) flagged. */
    private updateCurrentView(currentViewStartDate: Date, view: IWeekView): IWeekView {
        const selectedIndex = dayDifference(currentViewStartDate, this.calendarService.currentDate()),
            todayIndex = dayDifference(currentViewStartDate, new Date()),
            autoSelect = this.autoSelect();

        return {
            ...view,
            dates: view.dates.map((date, i) => ({
                ...date,
                selected: autoSelect && i === selectedIndex,
                current: date.current || i === todayIndex
            }))
        };
    }

    daySelected(viewDate: IWeekViewDateRow) {
        const selectedDate = viewDate.date,
            index = this.currentViewIndex(),
            view = this.views()[index],
            selectedIndex = dayDifference(this.range.startTime, selectedDate);

        this.calendarService.setCurrentDate(selectedDate);
        this.views.update(views => replaceAt(views, index, {
            ...view,
            dates: view.dates.map((date, i) => ({ ...date, selected: i === selectedIndex }))
        }));

        this.onDayHeaderSelected.emit({
            selectedTime: selectedDate,
            events: viewDate.events.map(e => e.event),
            disabled: this.markDisabled()?.(selectedDate) ?? false
        });
    }


    setScrollPosition(scrollPosition: number) {
        this.initScrollPosition.set(scrollPosition);
    }
}
