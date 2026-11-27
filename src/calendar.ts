import { Component, EventEmitter, Input, OnInit, Output, TemplateRef, Inject, LOCALE_ID, NgZone, ChangeDetectionStrategy, OnDestroy } from '@angular/core';
import { Subscription } from 'rxjs';
import { CalendarService } from './calendar.service';
import SwiperCore from 'swiper';
import { DatePipe, NgClass, NgStyle, NgTemplateOutlet } from '@angular/common';
import { IonicSlides, IonItem, IonList } from '@ionic/angular';
import { MonthViewComponent } from './monthview';
import { WeekViewComponent } from './weekview';
import { DayViewComponent } from './dayview';
import { IEvent, CalendarMode, QueryMode, Step, IMonthViewDisplayEventTemplateContext, IMonthViewEventDetailTemplateContext, IDisplayWeekViewHeader, IDisplayAllDayEvent, IDisplayEvent, IWeekViewAllDayEventSectionTemplateContext, IDayViewAllDayEventSectionTemplateContext, IWeekViewNormalEventSectionTemplateContext, IDayViewNormalEventSectionTemplateContext, IDateFormatter, IRange, ITimeSelected } from './calendar.interface';

SwiperCore.use([IonicSlides]);


@Component({
    selector: 'calendar',
    imports: [NgClass, NgStyle, NgTemplateOutlet, DatePipe, IonList, IonItem, MonthViewComponent, WeekViewComponent, DayViewComponent],
    templateUrl: './calendar.html',
    styleUrls: ['./calendar.css'],
    providers: [CalendarService],
    changeDetection: ChangeDetectionStrategy.Eager
})
export class CalendarComponent implements OnInit, OnDestroy {
    @Input()
    get currentDate():Date {
        return this._currentDate;
    }

    set currentDate(val:Date) {
        if (!val) {
            val = new Date();
        }

        this._currentDate = val;
        this.calendarService.setCurrentDate(val, true);
        this.onCurrentDateChanged.emit(this._currentDate);
    }

    @Input() eventSource:IEvent[] = [];
    @Input() calendarMode:CalendarMode = 'month';
    @Input() formatDay = 'd';
    @Input() formatDayHeader = 'EEE';
    @Input() formatDayTitle = 'MMMM dd, yyyy';
    @Input() formatWeekTitle = 'MMMM yyyy, \'Week\' w';
    @Input() formatMonthTitle = 'MMMM yyyy';
    @Input() formatWeekViewDayHeader = 'EEE d';
    @Input() formatHourColumn = 'ha';
    @Input() showEventDetail = true;
    @Input() startingDayMonth = 0;
    @Input() startingDayWeek = 0;
    @Input() allDayLabel = 'all day';
    @Input() noEventsLabel = 'No Events';
    @Input() queryMode:QueryMode = 'local';
    @Input() step:Step = Step.Hour;
    @Input() timeInterval = 60;
    @Input() autoSelect = true;
    @Input() markDisabled?:(date:Date) => boolean;
    @Input() monthviewDisplayEventTemplate?:TemplateRef<IMonthViewDisplayEventTemplateContext>;
    @Input() monthviewInactiveDisplayEventTemplate?:TemplateRef<IMonthViewDisplayEventTemplateContext>;
    @Input() monthviewEventDetailTemplate?:TemplateRef<IMonthViewEventDetailTemplateContext>;
    @Input() weekviewHeaderTemplate?:TemplateRef<IDisplayWeekViewHeader>;
    @Input() weekviewAllDayEventTemplate?:TemplateRef<IDisplayAllDayEvent>;
    @Input() weekviewNormalEventTemplate?:TemplateRef<IDisplayEvent>;
    @Input() dayviewCategoryItemTemplate?: TemplateRef<string>;
    @Input() dayviewAllDayEventTemplate?:TemplateRef<IDisplayAllDayEvent>;
    @Input() dayviewNormalEventTemplate?:TemplateRef<IDisplayEvent>;
    @Input() weekviewAllDayEventSectionTemplate?:TemplateRef<IWeekViewAllDayEventSectionTemplateContext>;
    @Input() weekviewNormalEventSectionTemplate?:TemplateRef<IWeekViewNormalEventSectionTemplateContext>;
    @Input() dayviewAllDayEventSectionTemplate?:TemplateRef<IDayViewAllDayEventSectionTemplateContext>;
    @Input() dayviewNormalEventSectionTemplate?:TemplateRef<IDayViewNormalEventSectionTemplateContext>;
    @Input() weekviewInactiveAllDayEventSectionTemplate?:TemplateRef<IWeekViewAllDayEventSectionTemplateContext>;
    @Input() weekviewInactiveNormalEventSectionTemplate?:TemplateRef<IWeekViewNormalEventSectionTemplateContext>;
    @Input() dayviewInactiveAllDayEventSectionTemplate?:TemplateRef<IDayViewAllDayEventSectionTemplateContext>;
    @Input() dayviewInactiveNormalEventSectionTemplate?:TemplateRef<IDayViewNormalEventSectionTemplateContext>;
    @Input() dateFormatter?:IDateFormatter;
    @Input() dir = "";
    @Input() scrollToHour = 0;
    @Input() preserveScrollPosition = false;
    @Input() lockSwipeToPrev = false;
    @Input() lockSwipeToNext = false;
    @Input() lockSwipes = false;
    @Input() locale = "";
    @Input() startHour = 0;
    @Input() endHour = 24;
    @Input() sliderOptions:any;
    @Input() dayviewCategorySource?:Set<string>;
    @Input() dayviewShowCategoryView = false;

    @Output() onCurrentDateChanged = new EventEmitter<Date>();
    @Output() onRangeChanged = new EventEmitter<IRange>();
    @Output() onEventSelected = new EventEmitter<IEvent>();
    @Output() onTimeSelected = new EventEmitter<ITimeSelected>();
    @Output() onDayHeaderSelected = new EventEmitter<ITimeSelected>();
    @Output() onTitleChanged = new EventEmitter<string>(true);

    private _currentDate:Date =  new Date();
    public hourParts = 1;
    public hourSegments = 1;
    private currentDateChangedFromChildrenSubscription?:Subscription;

    constructor(private calendarService:CalendarService, @Inject(LOCALE_ID) private appLocale:string, private ngZone: NgZone) {
        this.locale = appLocale;
    }

    ngOnInit() {
        if (this.autoSelect) {
            if (this.autoSelect.toString() === 'false') {
                this.autoSelect = false;
            } else {
                this.autoSelect = true;
            }
        }
        this.hourSegments = 60 / this.timeInterval;
        this.hourParts = 60 / this.step;
        if(this.hourParts <= this.hourSegments) {
            this.hourParts = 1;
        } else {
            this.hourParts = this.hourParts / this.hourSegments;
        }
        this.startHour = parseInt(this.startHour.toString());
        this.endHour = parseInt(this.endHour.toString());
        this.calendarService.queryMode = this.queryMode;

        this.currentDateChangedFromChildrenSubscription = this.calendarService.currentDateChangedFromChildren$.subscribe(currentDate => {
            this._currentDate = currentDate;
            this.onCurrentDateChanged.emit(currentDate);
        });
    }

    ngOnDestroy() {
        if (this.currentDateChangedFromChildrenSubscription) {
            this.currentDateChangedFromChildrenSubscription.unsubscribe();
            this.currentDateChangedFromChildrenSubscription = undefined;
        }
    }

    rangeChanged(range:IRange) {
        this.onRangeChanged.emit(range);
    }

    eventSelected(event:IEvent) {
        this.onEventSelected.emit(event);
    }

    timeSelected(timeSelected:ITimeSelected) {
        this.onTimeSelected.emit(timeSelected);
    }

    daySelected(daySelected:ITimeSelected) {
        this.onDayHeaderSelected.emit(daySelected);
    }

    titleChanged(title:string) {
        this.onTitleChanged.emit(title);
    }

    loadEvents() {
        this.calendarService.loadEvents();
    }

    slideNext() {
        this.calendarService.slide(1);
    }

    slidePrev() {
        this.calendarService.slide(-1);
    }

    update() {
        this.calendarService.update();
    }
}
