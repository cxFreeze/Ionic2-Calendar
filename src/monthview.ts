import {
    Component,
    DestroyRef,
    ElementRef,
    OnInit,
    TemplateRef,
    afterNextRender,
    computed,
    effect,
    inject,
    input,
    output,
    signal,
    viewChild
} from '@angular/core';
import { formatDate, NgClass, NgTemplateOutlet } from '@angular/common';
import { Swiper } from 'swiper';
import { SwiperOptions } from 'swiper/types';

import type {
    IDateFormatter,
    IEvent,
    IMonthView,
    IMonthViewDisplayEventTemplateContext,
    IMonthViewEventDetailTemplateContext,
    IMonthViewRow,
    IRange,
    ITimeSelected,
    QueryMode
} from './calendar.interface';
import { CalendarService } from './calendar.service';
import {
    ONE_DAY,
    SLIDE_COUNT,
    buildAdjacentViews,
    dayDifference,
    getAdjacentCalendarDate,
    onChanges,
    replaceAt,
    toMidnightRange
} from './calendar.utils';

const CELL_COUNT = 42;

function compareEvent(event1: IEvent, event2: IEvent): number {
    if (event1.allDay) {
        return 1;
    } else if (event2.allDay) {
        return -1;
    }
    return event1.startTime.getTime() - event2.startTime.getTime();
}

/** First day displayed by the month grid of `currentDate` (6 weeks starting on `startingDay`). */
export function getMonthRange(currentDate: Date, startingDay: number): IRange {
    const firstDayOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1, 12, 0, 0), // noon: no DST problem
        difference = startingDay - firstDayOfMonth.getDay(),
        numDisplayedFromPreviousMonth = difference > 0 ? 7 - difference : -difference,
        startTime = new Date(firstDayOfMonth.getTime());

    if (numDisplayedFromPreviousMonth > 0) {
        startTime.setDate(-numDisplayedFromPreviousMonth + 1);
    }
    const endTime = new Date(startTime.getTime());
    endTime.setDate(endTime.getDate() + CELL_COUNT);
    return { startTime, endTime };
}

/** A copy of `view` whose cells hold the events of `eventSource` overlapping them, sorted. */
export function fillMonthView(view: IMonthView, eventSource: readonly IEvent[] | undefined, range: IRange): IMonthView {
    const dates: IMonthViewRow[] = view.dates.map(date => ({ ...date, events: [], hasEvent: false })),
        { startTime, endTime } = range,
        utcStartTime = Date.UTC(startTime.getFullYear(), startTime.getMonth(), startTime.getDate()),
        utcEndTime = Date.UTC(endTime.getFullYear(), endTime.getMonth(), endTime.getDate()),
        eps = 0.0006;

    for (const event of eventSource ?? []) {
        // Background events (working hours, availability…) only exist in the week and day views.
        if (event.background) {
            continue;
        }
        const eventStartTime = event.startTime,
            eventEndTime = event.endTime;

        let eventUTCStartTime: number,
            eventUTCEndTime: number;
        if (event.allDay) {
            eventUTCStartTime = eventStartTime.getTime();
            eventUTCEndTime = eventEndTime.getTime();
        } else {
            eventUTCStartTime = Date.UTC(eventStartTime.getFullYear(), eventStartTime.getMonth(), eventStartTime.getDate());
            eventUTCEndTime = Date.UTC(eventEndTime.getFullYear(), eventEndTime.getMonth(), eventEndTime.getDate() + 1);
        }

        if (eventUTCEndTime <= utcStartTime || eventUTCStartTime >= utcEndTime) {
            continue;
        }

        const timeDifferenceStart = eventUTCStartTime < utcStartTime ? 0 : (eventUTCStartTime - utcStartTime) / ONE_DAY,
            timeDifferenceEnd = (Math.min(eventUTCEndTime, utcEndTime) - utcStartTime) / ONE_DAY,
            endIndex = Math.ceil(timeDifferenceEnd - eps);

        for (let index = Math.floor(timeDifferenceStart); index < endIndex; index += 1) {
            dates[index].hasEvent = true;
            dates[index].events.push(event);
        }
    }

    for (const date of dates) {
        if (date.hasEvent) {
            date.events.sort(compareEvent);
        }
    }
    return { ...view, dates };
}

@Component({
    selector: 'monthview',
    imports: [NgClass, NgTemplateOutlet],
    templateUrl: './monthview.html',
    styleUrls: ['./monthview.css']
})
export class MonthViewComponent implements OnInit {
    private readonly calendarService = inject(CalendarService);
    private readonly swiperElement = viewChild.required<ElementRef<HTMLElement>>('monthViewSwiper');
    private slider?: Swiper;

    readonly monthviewDisplayEventTemplate = input.required<TemplateRef<IMonthViewDisplayEventTemplateContext>>();
    readonly monthviewInactiveDisplayEventTemplate = input.required<TemplateRef<IMonthViewDisplayEventTemplateContext>>();
    readonly monthviewEventDetailTemplate = input.required<TemplateRef<IMonthViewEventDetailTemplateContext>>();

    readonly formatDay = input<string>();
    readonly formatDayHeader = input<string>();
    readonly formatMonthTitle = input<string>();
    readonly eventSource = input<IEvent[]>();
    readonly queryMode = input<QueryMode>('local');
    readonly startingDayMonth = input(0);
    readonly showEventDetail = input(true);
    readonly noEventsLabel = input('');
    readonly autoSelect = input(true);
    readonly markDisabled = input<(date: Date) => boolean>();
    readonly locale = input.required<string>();
    readonly dateFormatter = input<IDateFormatter>();
    readonly dir = input('');
    readonly lockSwipeToPrev = input(false);
    readonly lockSwipeToNext = input(false);
    readonly lockSwipes = input(false);
    readonly sliderOptions = input<SwiperOptions>();

    readonly onRangeChanged = output<IRange>();
    readonly onTimeSelected = output<ITimeSelected>();
    readonly onTitleChanged = output<string>();

    readonly sliderIndexList = [0, 1, 2];
    readonly rowIndexList = [0, 1, 2, 3, 4, 5];
    readonly colIndexList = [0, 1, 2, 3, 4, 5, 6];

    /** The three slides of the Swiper loop; `views()[currentViewIndex()]` is the one displayed. */
    readonly views = signal<IMonthView[]>([]);
    readonly currentViewIndex = signal(0);
    /** Selected cell of the displayed month, whose events the detail list shows. */
    readonly selectedDate = signal<IMonthViewRow | undefined>(undefined);

    private range!: IRange;
    private moveOnSelected = false;

    private readonly formatDayLabel = computed(() => {
        const custom = this.dateFormatter()?.formatMonthViewDay;
        if (custom) {
            return custom;
        }
        const locale = 'en-US',
            format = this.formatDay() || 'mediumDate';
        return (date: Date) => formatDate(date, format, locale);
    });

    private readonly formatDayHeaderLabel = computed(() => {
        const custom = this.dateFormatter()?.formatMonthViewDayHeader;
        if (custom) {
            return custom;
        }
        const locale = this.locale(),
            format = this.formatDayHeader() || 'mediumDate';
        return (date: Date) => formatDate(date, format, locale);
    });

    private readonly formatTitle = computed(() => {
        const custom = this.dateFormatter()?.formatMonthViewTitle;
        if (custom) {
            return custom;
        }
        const locale = this.locale(),
            format = this.formatMonthTitle() || 'mediumDate';
        return (date: Date) => formatDate(date, format, locale);
    });

    constructor() {
        onChanges(() => this.calendarService.parentDate(), () => this.refreshView(0));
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
        this.slider.on('transitionEnd', swiper => this.onSlideChanged(swiper.realIndex));

        if (this.dir() === 'rtl') {
            this.slider.changeLanguageDirection('rtl');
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
        this.move(direction);
    }

    private move(direction: number) {
        if (direction === 0) {
            return;
        }
        if (!this.moveOnSelected) {
            const adjacentDate = getAdjacentCalendarDate(this.calendarService.currentDate(), 'month', direction);
            this.calendarService.setCurrentDate(adjacentDate);
        }
        this.refreshView(direction);
        this.moveOnSelected = false;
    }

    private createDateObject(date: Date): IMonthViewRow {
        return {
            date,
            events: [],
            label: this.formatDayLabel()(date),
            secondary: false,
            disabled: this.markDisabled()?.(date) ?? false
        };
    }

    private getViewData(startTime: Date): IMonthView {
        const date = startTime.getDate(),
            month = (startTime.getMonth() + (date !== 1 ? 1 : 0)) % 12,
            current = new Date(startTime.getTime()),
            dates: IMonthViewRow[] = [];

        for (let i = 0; i < CELL_COUNT; i++) {
            const dateObject = this.createDateObject(new Date(current.getTime()));
            dateObject.secondary = dateObject.date.getMonth() !== month;
            dates.push(dateObject);
            current.setDate(current.getDate() + 1);
        }

        const formatDayHeader = this.formatDayHeaderLabel();
        return {
            dates,
            dayHeaders: dates.slice(0, 7).map(day => formatDayHeader(day.date))
        };
    }

    getHighlightClass(date: IMonthViewRow): string {
        const classes: string[] = [];
        if (date.hasEvent) {
            classes.push(date.secondary ? 'monthview-secondary-with-event' : 'monthview-primary-with-event');
        }
        if (date.selected) {
            classes.push('monthview-selected');
        }
        if (date.current) {
            classes.push('monthview-current');
        }
        if (date.secondary) {
            classes.push('text-muted');
        }
        if (date.disabled) {
            classes.push('monthview-disabled');
        }
        return classes.join(' ');
    }

    private onDataLoaded() {
        const index = this.currentViewIndex(),
            view = fillMonthView(this.views()[index], this.eventSource(), this.range),
            selectedDate = view.dates.find(date => date.selected);

        this.views.update(views => replaceAt(views, index, view));
        this.selectedDate.set(selectedDate);

        if (this.autoSelect() && selectedDate) {
            this.onTimeSelected.emit({
                selectedTime: selectedDate.date,
                events: selectedDate.events,
                disabled: selectedDate.disabled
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
            startingDay = this.startingDayMonth(),
            index = this.currentViewIndex();

        this.range = getMonthRange(currentDate, startingDay);
        this.onTitleChanged.emit(this.getTitle());

        const views = buildAdjacentViews(this.views(), index, direction, offset => {
            const date = offset === 0 ? currentDate : getAdjacentCalendarDate(currentDate, 'month', offset);
            return this.getViewData(getMonthRange(date, startingDay).startTime);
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
        const currentViewStartDate = this.range.startTime,
            date = currentViewStartDate.getDate(),
            month = (currentViewStartDate.getMonth() + (date !== 1 ? 1 : 0)) % 12,
            year = currentViewStartDate.getFullYear() + (date !== 1 && month === 0 ? 1 : 0),
            headerDate = new Date(year, month, 1, 12, 0, 0, 0);
        return this.formatTitle()(headerDate);
    }

    select(viewDate: IMonthViewRow) {
        if (!this.views().length) {
            return;
        }

        const selectedDate = viewDate.date;

        if (!viewDate.disabled) {
            const currentCalendarDate = this.calendarService.currentDate(),
                currentMonth = currentCalendarDate.getMonth(),
                currentYear = currentCalendarDate.getFullYear(),
                selectedMonth = selectedDate.getMonth(),
                selectedYear = selectedDate.getFullYear();
            let direction = 0;

            if (currentYear === selectedYear) {
                if (currentMonth !== selectedMonth) {
                    direction = currentMonth < selectedMonth ? 1 : -1;
                }
            } else {
                direction = currentYear < selectedYear ? 1 : -1;
            }

            this.calendarService.setCurrentDate(selectedDate);
            if (direction === 0) {
                const selectedIndex = dayDifference(this.range.startTime, selectedDate);
                if (selectedIndex >= 0 && selectedIndex < CELL_COUNT) {
                    const index = this.currentViewIndex(),
                        view = this.views()[index],
                        dates = view.dates.map((date, i) => ({ ...date, selected: i === selectedIndex }));
                    this.views.update(views => replaceAt(views, index, { ...view, dates }));
                    this.selectedDate.set(dates[selectedIndex]);
                }
            } else {
                this.moveOnSelected = true;
                this.slide(direction);
            }
        }

        this.onTimeSelected.emit({ selectedTime: selectedDate, events: viewDate.events, disabled: viewDate.disabled });
    }

    /** A copy of `view` with today and the selected day (the current date) flagged. */
    private updateCurrentView(currentViewStartDate: Date, view: IMonthView): IMonthView {
        const selectedIndex = dayDifference(currentViewStartDate, this.calendarService.currentDate()),
            todayIndex = dayDifference(currentViewStartDate, new Date()),
            canSelect = selectedIndex >= 0 && selectedIndex < CELL_COUNT && !view.dates[selectedIndex].disabled &&
                (this.autoSelect() || this.moveOnSelected),
            dates = view.dates.map((date, i) => ({
                ...date,
                selected: canSelect && i === selectedIndex,
                current: date.current || i === todayIndex
            }));

        this.selectedDate.set(canSelect ? dates[selectedIndex] : undefined);
        return { ...view, dates };
    }

}
