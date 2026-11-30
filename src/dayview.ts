import { formatDate, NgClass, NgStyle, NgTemplateOutlet } from '@angular/common';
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
    IDayView,
    IDayViewAllDayEventSectionTemplateContext,
    IDayViewCategoryItemTemplateContext,
    IDayViewNormalEventSectionTemplateContext,
    IDayViewRow,
    IDisplayAllDayEvent,
    IDisplayAllDayEventTemplateContext,
    IDisplayEvent,
    IDisplayEventTemplateContext,
    IEvent,
    IRange,
    ITimeSelected,
    QueryMode
} from './calendar.interface';
import { CalendarService } from './calendar.service';
import {
    ONE_HOUR,
    SLIDE_COUNT,
    backgroundEventsBetween,
    buildAdjacentViews,
    compareEventByStartOffset,
    getAdjacentCalendarDate,
    localTimeSpan,
    onChanges,
    placeEvents,
    replaceAt,
    toMidnightRange
} from './calendar.utils';
import { InitPositionScrollComponent } from './init-position-scroll';
import type { TimeGridOptions } from './weekview';

/** The day containing `currentDate`, from noon to noon (noon: no DST problem). */
export function getDayRange(currentDate: Date): IRange {
    const year = currentDate.getFullYear(),
        month = currentDate.getMonth(),
        date = currentDate.getDate();
    return {
        startTime: new Date(year, month, date, 12, 0, 0),
        endTime: new Date(year, month, date + 1, 12, 0, 0)
    };
}

function createDateObjects(startTime: Date, startHour: number, endHour: number, timeInterval: number): IDayViewRow[] {
    const rows: IDayViewRow[] = [],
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
            const time = new Date(startTime.getTime());
            time.setHours(hour, interval);
            time.setDate(currentDate);
            rows.push({ time, events: [], backgroundEvents: [], eventsGroupByCategory: new Map() });
        }
    }
    return rows;
}

/**
 * A copy of `view` holding the events of `eventSource` that overlap `range`: all-day events in
 * their section, timed events in the hour cell where they start, with their column and width.
 * When `categories` is given, timed and all-day events are also grouped by category.
 */
export function fillDayView(view: IDayView, eventSource: readonly IEvent[] | undefined, range: IRange,
                            options: TimeGridOptions, categories?: ReadonlySet<string>): IDayView {
    const { startHour, endHour, hourSegments, hourParts, rtl } = options,
        hourRange = (endHour - startHour) * hourSegments,
        rows: IDayViewRow[] = view.rows.map(row => ({ ...row, events: [], backgroundEvents: [], eventsGroupByCategory: undefined })),
        allDayEvents: IDisplayAllDayEvent[] = [],
        startTime = range.startTime,
        endTime = range.endTime,
        utcStartTime = Date.UTC(startTime.getFullYear(), startTime.getMonth(), startTime.getDate()),
        utcEndTime = Date.UTC(endTime.getFullYear(), endTime.getMonth(), endTime.getDate()),
        eps = 0.016,
        rangeStartRowIndex = startHour * hourSegments,
        rangeEndRowIndex = endHour * hourSegments;
    let normalEventInRange = false;

    for (const event of eventSource ?? []) {
        if (event.hideInWeekAndDay) {
            continue;
        }
        const background = !!event.background,
            // An all-day background event shades the whole day: it is laid out like a timed event.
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
            allDayEvents.push({ event });
            continue;
        }

        const timeDifferenceStart = eventUTCStartTime < utcStartTime ? 0 :
                (eventStartTime.getHours() + eventStartTime.getMinutes() / 60) * hourSegments,
            timeDifferenceEnd = eventUTCEndTime > utcEndTime ? (utcEndTime - utcStartTime) / ONE_HOUR * hourSegments :
                (eventEndTime.getHours() + eventEndTime.getMinutes() / 60) * hourSegments;

        let startIndex = Math.floor(timeDifferenceStart),
            endIndex = Math.ceil(timeDifferenceEnd - eps),
            startOffset = 0,
            endOffset = 0;
        if (hourParts !== 1) {
            if (startIndex >= rangeStartRowIndex) {
                startOffset = Math.floor((timeDifferenceStart - startIndex) * hourParts);
            }
            if (endIndex <= rangeEndRowIndex) {
                endOffset = Math.floor((endIndex - timeDifferenceEnd) * hourParts);
            }
        }

        if (startIndex < rangeStartRowIndex) {
            startIndex = 0;
        } else {
            startIndex -= rangeStartRowIndex;
        }
        if (endIndex > rangeEndRowIndex) {
            endIndex = rangeEndRowIndex;
        }
        endIndex -= rangeStartRowIndex;

        if (startIndex < endIndex) {
            const displayEvent: IDisplayEvent = { event, startIndex, endIndex, startOffset, endOffset, position: 0 };
            const row = rows[startIndex];
            if (background) {
                // Full width behind the other events: kept out of the overlap layout.
                displayEvent.overlapNumber = 1;
                row.backgroundEvents.push(displayEvent);
                continue;
            }
            normalEventInRange = true;
            row.events.push(displayEvent);

            if (categories && event.category) {
                const groupedEvents = row.eventsGroupByCategory ??= new Map<string, IDisplayEvent[]>();
                const categoryEvents = groupedEvents.get(event.category);
                if (categoryEvents) {
                    categoryEvents.push(displayEvent);
                } else {
                    groupedEvents.set(event.category, [displayEvent]);
                }
            }
        }
    }

    if (normalEventInRange) {
        if (categories) {
            for (const category of categories) {
                let displayEvents: IDisplayEvent[] = [];
                for (let hour = 0; hour < hourRange; hour += 1) {
                    const groupedEvents = rows[hour].eventsGroupByCategory?.get(category);
                    if (groupedEvents) {
                        groupedEvents.sort(compareEventByStartOffset);
                        displayEvents = displayEvents.concat(groupedEvents);
                    }
                }
                if (displayEvents.length > 0) {
                    placeEvents(displayEvents, hourRange, hourParts, rtl);
                }
            }
        } else {
            let orderedEvents: IDisplayEvent[] = [];
            for (let hour = 0; hour < hourRange; hour += 1) {
                rows[hour].events.sort(compareEventByStartOffset);
                orderedEvents = orderedEvents.concat(rows[hour].events);
            }
            if (orderedEvents.length > 0) {
                placeEvents(orderedEvents, hourRange, hourParts, rtl);
            }
        }
    }

    let categorizedAllDayEventsMap = view.categorizedAllDayEventsMap;
    if (categories) {
        categorizedAllDayEventsMap = new Map<string, IDisplayAllDayEvent[]>();
        for (const displayAllDayEvent of allDayEvents) {
            const category = displayAllDayEvent.event.category;
            if (category) {
                const categoryEvents = categorizedAllDayEventsMap.get(category);
                if (categoryEvents) {
                    categoryEvents.push(displayAllDayEvent);
                } else {
                    categorizedAllDayEventsMap.set(category, [displayAllDayEvent]);
                }
            }
        }
    }

    return { ...view, rows, allDayEvents, categorizedAllDayEventsMap };
}

@Component({
    selector: 'dayview',
    imports: [NgClass, NgStyle, NgTemplateOutlet, InitPositionScrollComponent],
    templateUrl: './dayview.html',
    styleUrls: ['./dayview.css'],
    encapsulation: ViewEncapsulation.None,
    host: { class: 'dayview' }
})
export class DayViewComponent implements OnInit {
    private readonly calendarService = inject(CalendarService);
    private readonly elm = inject<ElementRef<HTMLElement>>(ElementRef);
    private readonly swiperElement = viewChild.required<ElementRef<HTMLElement>>('dayViewSwiper');
    private slider?: Swiper;

    readonly dayviewCategoryItemTemplate = input.required<TemplateRef<IDayViewCategoryItemTemplateContext>>();
    readonly dayviewAllDayEventTemplate = input.required<TemplateRef<IDisplayAllDayEventTemplateContext>>();
    readonly dayviewNormalEventTemplate = input.required<TemplateRef<IDisplayEventTemplateContext>>();
    readonly dayviewBackgroundEventTemplate = input.required<TemplateRef<IDisplayEventTemplateContext>>();
    readonly dayviewAllDayEventSectionTemplate = input.required<TemplateRef<IDayViewAllDayEventSectionTemplateContext>>();
    readonly dayviewNormalEventSectionTemplate = input.required<TemplateRef<IDayViewNormalEventSectionTemplateContext>>();
    readonly dayviewInactiveAllDayEventSectionTemplate = input.required<TemplateRef<IDayViewAllDayEventSectionTemplateContext>>();
    readonly dayviewInactiveNormalEventSectionTemplate = input.required<TemplateRef<IDayViewNormalEventSectionTemplateContext>>();

    readonly formatHourColumn = input<string>();
    readonly formatDayTitle = input<string>();
    readonly allDayLabel = input<string>();
    readonly hourParts = input.required<number>();
    readonly eventSource = input<IEvent[]>();
    readonly queryMode = input<QueryMode>('local');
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
    readonly dayviewCategorySource = input<Set<string>>();
    readonly dayviewShowCategoryView = input(false);

    readonly onRangeChanged = output<IRange>();
    readonly onTimeSelected = output<ITimeSelected>();
    readonly onTitleChanged = output<string>();

    readonly sliderIndexList = [0, 1, 2];
    /** The three slides of the Swiper loop; `views()[currentViewIndex()]` is the one displayed. */
    readonly views = signal<IDayView[]>([]);
    readonly currentViewIndex = signal(0);
    readonly initScrollPosition = signal<number | undefined>(undefined);

    private range!: IRange;

    private readonly formatTitle = computed(() => {
        const custom = this.dateFormatter()?.formatDayViewTitle;
        if (custom) {
            return custom;
        }
        const locale = this.locale(),
            format = this.formatDayTitle() || 'mediumDate';
        return (date: Date) => formatDate(date, format, locale);
    });

    private readonly formatHourColumnLabel = computed(() => {
        const custom = this.dateFormatter()?.formatDayViewHourColumn;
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
            // handle edge case for DST
            if (hour === 0 && row.time.getHours() !== startHour) {
                const shifted = new Date(row.time);
                shifted.setDate(shifted.getDate() + 1);
                shifted.setHours(startHour);
                return format(shifted);
            }
            return format(row.time);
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
                .querySelector('.dayview-normal-event-container')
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
        const adjacentDate = getAdjacentCalendarDate(this.calendarService.currentDate(), 'day', direction);
        this.calendarService.setCurrentDate(adjacentDate);
        this.refreshView(direction);
    }

    private getViewData(startTime: Date): IDayView {
        return {
            rows: createDateObjects(startTime, this.startHour(), this.endHour(), this.hourSegments()),
            allDayEvents: [],
            categorizedAllDayEventsMap: new Map<string, IDisplayAllDayEvent[]>()
        };
    }

    private onDataLoaded() {
        const index = this.currentViewIndex(),
            categories = this.dayviewShowCategoryView() ? this.dayviewCategorySource() : undefined,
            view = fillDayView(this.views()[index], this.eventSource(), this.range, {
                startHour: this.startHour(),
                endHour: this.endHour(),
                hourSegments: this.hourSegments(),
                hourParts: this.hourParts(),
                rtl: this.dir() === 'rtl'
            }, categories);

        this.views.update(views => replaceAt(views, index, view));
    }

    /**
     * Rebuilds the slides around the current date: all of them (`direction` 0) or only the one now
     * ahead after a swipe. Then emits the title and loads the events of the new range (local mode)
     * or asks the consumer for them (remote mode).
     */
    private refreshView(direction: number) {
        const currentDate = this.calendarService.currentDate();

        this.range = getDayRange(currentDate);
        this.onTitleChanged.emit(this.getTitle());

        this.views.set(buildAdjacentViews(this.views(), this.currentViewIndex(), direction, offset => {
            const date = offset === 0 ? currentDate : getAdjacentCalendarDate(currentDate, 'day', offset);
            return this.getViewData(getDayRange(date).startTime);
        }));

        if (this.queryMode() === 'local') {
            if (this.eventSource()) {
                this.onDataLoaded();
            }
        } else {
            this.onRangeChanged.emit(toMidnightRange(this.range));
        }
    }

    private getTitle(): string {
        const startingDate = new Date(this.range.startTime.getTime());
        startingDate.setHours(12, 0, 0, 0);
        return this.formatTitle()(startingDate);
    }

    select(row: IDayViewRow, category?: string) {
        const selectedTime = row.time,
            events = category ? row.eventsGroupByCategory?.get(category) ?? [] : row.events;

        const slotEnd = new Date(selectedTime.getTime() + ONE_HOUR / this.hourSegments()),
            backgroundEvents = backgroundEventsBetween(this.eventSource(), selectedTime, slotEnd)
                .filter(event => !category || !event.category || event.category === category);

        this.onTimeSelected.emit({
            selectedTime,
            category,
            events: events.map(e => e.event),
            backgroundEvents,
            disabled: this.markDisabled()?.(selectedTime) ?? false
        });
    }


    /** Background events shown in a category column: those of that category and those without one. */
    backgroundEventsFor(row: IDayViewRow, category: string): IDisplayEvent[] {
        return row.backgroundEvents.filter(displayEvent => !displayEvent.event.category || displayEvent.event.category === category);
    }

    setScrollPosition(scrollPosition: number) {
        this.initScrollPosition.set(scrollPosition);
    }
}
