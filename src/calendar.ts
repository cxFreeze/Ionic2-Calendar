import {
    Component,
    DestroyRef,
    ElementRef,
    LOCALE_ID,
    OnInit,
    TemplateRef,
    afterNextRender,
    booleanAttribute,
    computed,
    effect,
    inject,
    input,
    model,
    numberAttribute,
    output,
    untracked,
    viewChild
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe, NgClass, NgStyle, NgTemplateOutlet } from '@angular/common';
import { IonicSlides, IonItem, IonList } from '@ionic/angular';
import SwiperCore from 'swiper';
import { SwiperOptions } from 'swiper/types';

import { CalendarService } from './calendar.service';
import { MonthViewComponent } from './monthview';
import { WeekViewComponent } from './weekview';
import { DayViewComponent } from './dayview';
import { guardRefresher } from './refresher-guard';
import {
    CalendarMode,
    IDateFormatter,
    IDayViewAllDayEventSectionTemplateContext,
    IDayViewCategoryItemTemplateContext,
    IDayViewNormalEventSectionTemplateContext,
    IDisplayAllDayEventTemplateContext,
    IDisplayEventTemplateContext,
    IDisplayWeekViewHeader,
    IEvent,
    IMonthViewDisplayEventTemplateContext,
    IMonthViewEventDetailTemplateContext,
    IRange,
    ITimeSelected,
    IWeekViewAllDayEventSectionTemplateContext,
    IWeekViewNormalEventSectionTemplateContext,
    QueryMode,
    Step
} from './calendar.interface';

SwiperCore.use([IonicSlides]);

@Component({
    selector: 'calendar',
    imports: [NgClass, NgStyle, NgTemplateOutlet, DatePipe, IonList, IonItem, MonthViewComponent, WeekViewComponent, DayViewComponent],
    templateUrl: './calendar.html',
    styleUrls: ['./calendar.css'],
    providers: [CalendarService]
})
export class CalendarComponent implements OnInit {
    private readonly calendarService = inject(CalendarService);
    private readonly appLocale = inject(LOCALE_ID);

    /**
     * Date the calendar shows. Setting it moves the calendar to that date; navigating inside the
     * calendar updates it, so it also supports two-way binding: `[(currentDate)]="date"`.
     */
    readonly currentDate = model<Date | null | undefined>();

    readonly eventSource = input<IEvent[]>([]);
    readonly calendarMode = input<CalendarMode>('month');
    readonly formatDay = input('d');
    readonly formatDayHeader = input('EEE');
    readonly formatDayTitle = input('MMMM dd, yyyy');
    readonly formatWeekTitle = input('MMMM yyyy, \'Week\' w');
    readonly formatMonthTitle = input('MMMM yyyy');
    readonly formatWeekViewDayHeader = input('EEE d');
    readonly formatHourColumn = input('ha');
    readonly showEventDetail = input(true, { transform: booleanAttribute });
    readonly startingDayMonth = input(0, { transform: numberAttribute });
    readonly startingDayWeek = input(0, { transform: numberAttribute });
    readonly allDayLabel = input('all day');
    readonly noEventsLabel = input('No Events');
    readonly queryMode = input<QueryMode>('local');
    readonly step = input<Step>(Step.Hour);
    readonly timeInterval = input(60, { transform: numberAttribute });
    readonly autoSelect = input(true, { transform: booleanAttribute });
    readonly markDisabled = input<(date: Date) => boolean>();
    readonly monthviewDisplayEventTemplate = input<TemplateRef<IMonthViewDisplayEventTemplateContext>>();
    readonly monthviewInactiveDisplayEventTemplate = input<TemplateRef<IMonthViewDisplayEventTemplateContext>>();
    readonly monthviewEventDetailTemplate = input<TemplateRef<IMonthViewEventDetailTemplateContext>>();
    readonly weekviewHeaderTemplate = input<TemplateRef<IDisplayWeekViewHeader>>();
    readonly weekviewAllDayEventTemplate = input<TemplateRef<IDisplayAllDayEventTemplateContext>>();
    readonly weekviewNormalEventTemplate = input<TemplateRef<IDisplayEventTemplateContext>>();
    /** Content of a background event (`IEvent.background`); a tinted block with the title by default. */
    readonly weekviewBackgroundEventTemplate = input<TemplateRef<IDisplayEventTemplateContext>>();
    readonly dayviewCategoryItemTemplate = input<TemplateRef<IDayViewCategoryItemTemplateContext>>();
    readonly dayviewAllDayEventTemplate = input<TemplateRef<IDisplayAllDayEventTemplateContext>>();
    readonly dayviewNormalEventTemplate = input<TemplateRef<IDisplayEventTemplateContext>>();
    /** Content of a background event (`IEvent.background`); a tinted block with the title by default. */
    readonly dayviewBackgroundEventTemplate = input<TemplateRef<IDisplayEventTemplateContext>>();
    readonly weekviewAllDayEventSectionTemplate = input<TemplateRef<IWeekViewAllDayEventSectionTemplateContext>>();
    readonly weekviewNormalEventSectionTemplate = input<TemplateRef<IWeekViewNormalEventSectionTemplateContext>>();
    readonly dayviewAllDayEventSectionTemplate = input<TemplateRef<IDayViewAllDayEventSectionTemplateContext>>();
    readonly dayviewNormalEventSectionTemplate = input<TemplateRef<IDayViewNormalEventSectionTemplateContext>>();
    readonly weekviewInactiveAllDayEventSectionTemplate = input<TemplateRef<IWeekViewAllDayEventSectionTemplateContext>>();
    readonly weekviewInactiveNormalEventSectionTemplate = input<TemplateRef<IWeekViewNormalEventSectionTemplateContext>>();
    readonly dayviewInactiveAllDayEventSectionTemplate = input<TemplateRef<IDayViewAllDayEventSectionTemplateContext>>();
    readonly dayviewInactiveNormalEventSectionTemplate = input<TemplateRef<IDayViewNormalEventSectionTemplateContext>>();
    readonly dateFormatter = input<IDateFormatter>();
    readonly dir = input('');
    readonly scrollToHour = input(0, { transform: numberAttribute });
    readonly preserveScrollPosition = input(false, { transform: booleanAttribute });
    readonly lockSwipeToPrev = input(false, { transform: booleanAttribute });
    readonly lockSwipeToNext = input(false, { transform: booleanAttribute });
    readonly lockSwipes = input(false, { transform: booleanAttribute });
    /** Locale used by the default date formats; the application's `LOCALE_ID` when empty. */
    readonly locale = input('');
    readonly startHour = input(0, { transform: numberAttribute });
    readonly endHour = input(24, { transform: numberAttribute });
    readonly sliderOptions = input<SwiperOptions>();
    readonly dayviewCategorySource = input<Set<string>>();
    readonly dayviewShowCategoryView = input(false, { transform: booleanAttribute });

    readonly onCurrentDateChanged = output<Date>();
    readonly onRangeChanged = output<IRange>();
    readonly onEventSelected = output<IEvent>();
    readonly onTimeSelected = output<ITimeSelected>();
    readonly onDayHeaderSelected = output<ITimeSelected>();
    readonly onTitleChanged = output<string>();

    protected readonly effectiveLocale = computed(() => this.locale() || this.appLocale);

    /** Rows per hour in the week and day views. */
    readonly hourSegments = computed(() => 60 / this.timeInterval());

    /** Sub-parts of a row used to position events in the week and day views. */
    readonly hourParts = computed(() => {
        const hourParts = 60 / this.step(),
            hourSegments = this.hourSegments();
        return hourParts <= hourSegments ? 1 : hourParts / hourSegments;
    });

    private readonly monthView = viewChild(MonthViewComponent);
    private readonly weekView = viewChild(WeekViewComponent);
    private readonly dayView = viewChild(DayViewComponent);
    private readonly activeView = computed(() => this.monthView() ?? this.weekView() ?? this.dayView());

    /** Last `currentDate` value handled, to tell a date pushed by the consumer from our own updates. */
    private handledDate: Date | null | undefined;
    private dateInitialized = false;

    constructor() {
        effect(() => {
            const date = this.currentDate();
            untracked(() => this.applyCurrentDate(date));
        });

        this.calendarService.currentDateChangedFromViews$.pipe(takeUntilDestroyed()).subscribe(date => {
            this.handledDate = date;
            this.currentDate.set(date);
            this.onCurrentDateChanged.emit(date);
        });

        const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
            destroyRef = inject(DestroyRef);
        afterNextRender(() => destroyRef.onDestroy(guardRefresher(host)));
    }

    ngOnInit() {
        // Inputs are set at this point: the views, created next, start on the consumer's date.
        this.applyCurrentDate(this.currentDate());
    }

    /** Moves the calendar to a date pushed by the consumer (no-op for a value already handled). */
    private applyCurrentDate(value: Date | null | undefined) {
        const initial = !this.dateInitialized;
        if (!initial && value === this.handledDate) {
            return;
        }
        this.dateInitialized = true;
        this.handledDate = value;
        if (!value && initial) {
            // Not bound: the calendar starts on today, without notifying the consumer.
            return;
        }
        const date = value ?? new Date();
        this.calendarService.setCurrentDate(date, true);
        this.onCurrentDateChanged.emit(date);
    }

    rangeChanged(range: IRange) {
        this.onRangeChanged.emit(range);
    }

    eventSelected(event: IEvent) {
        this.onEventSelected.emit(event);
    }

    timeSelected(timeSelected: ITimeSelected) {
        this.onTimeSelected.emit(timeSelected);
    }

    daySelected(daySelected: ITimeSelected) {
        this.onDayHeaderSelected.emit(daySelected);
    }

    titleChanged(title: string) {
        // Views compute their title while being rendered: deliver it once rendering is over, so a
        // consumer can display it without an ExpressionChangedAfterItHasBeenChecked error.
        queueMicrotask(() => this.onTitleChanged.emit(title));
    }

    /** Reloads the events after the consumer mutated `eventSource` in place. */
    loadEvents() {
        this.activeView()?.loadEvents();
    }

    slideNext() {
        this.activeView()?.slide(1);
    }

    slidePrev() {
        this.activeView()?.slide(-1);
    }

    /** Recomputes the slider layout, e.g. after the calendar container was resized. */
    update() {
        this.activeView()?.update();
    }
}
