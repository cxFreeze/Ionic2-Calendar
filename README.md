# Ionic Calendar

Calendar component for Ionic / Angular with month, week and day views.

[![version](https://img.shields.io/npm/v/@cxfreeze/ionic-calendar/latest.svg)](https://www.npmjs.com/package/@cxfreeze/ionic-calendar)  
[![GitHub License](https://img.shields.io/npm/l/@cxfreeze/ionic-calendar.svg)](https://raw.githubusercontent.com/cxFreeze/Ionic2-Calendar/master/LICENSE)

**Version 4.0** targets Angular 22: standalone component, signal inputs, OnPush, and zoneless support. It also adds [background events](#background-events) (working hours, on-call duty, availability…). Upgrading from 3.x? Read the [migration guide](MIGRATION.md) and the [changelog](CHANGELOG.md).

# Table of Contents
1. [Demo](#demo)  
2. [Dependency](#dependency)  
3. [Usage](#usage)  
4. [Options](#options)  
5. [Callback](#callback)  
6. [View Customization Option](#view-customization-option)  
7. [EventSource](#eventsource)  
8. [Background events](#background-events)  
9. [Instance Methods](#instance-methods)  
10. [Localization](#localization)  
11. [Performance Tuning](#performance-tuning)  
12. [Known issues](#known-issues)  
13. [Common Questions](#common-questions)

# Demo
A demo application lives in `projects/demo`. Run it from a clone of the repository:

```
npm install
npm start                # with zone.js
npm run start:zoneless   # without zone.js
```

Older online demos (version 2.x and below) are available on StackBlitz:  
[2.0](https://stackblitz.com/edit/ionic-calendar-demo-2-2?file=src%2Fapp%2Fexample.component.html),  
[1.0](https://stackblitz.com/edit/ionic-calendar-demo-1-0?file=src%2Fapp%2Fexample.component.html),  
[0.x](https://stackblitz.com/edit/ionic-calendar-demo?file=pages%2Fhome%2Fhome.html).

## Month View
![Month View](https://github.com/twinssbc/ionic-calendar-demo/blob/main/images/month-view.png)

## Week View
![Week View](https://github.com/twinssbc/ionic-calendar-demo/blob/main/images/week-view.png)

## Day View
![Day View](https://github.com/twinssbc/ionic-calendar-demo/blob/main/images/day-view.png)

## Day View - Categorized
![Day View Categorized](https://github.com/twinssbc/ionic-calendar-demo/blob/main/images/day-view-categorized.png)

# Dependency
Version 4.0.x depends on Angular (>=22.0.0), Ionic (>=9.0.0), Swiper (>=11.0.6) and RxJS (>=7.4.0). Works with or without zone.js.  
Version 3.0.x depends on Angular (>=19.2.5), Ionic (>=7.8.6) and Swiper (>=11.0.6).  
Version 2.3.x depends on Ionic (>=7.0.0), Angular (>=17.0.0) and Swiper (>=11.0.0).  
Version 2.2.x depends on Ionic (>=7.0.0), Angular (>=17.0.0) and Swiper (>=10.1.0).  
Version 2.1.x depends on Ionic (>=7.0.0), Angular (>=16.0.0) and Swiper (>=10.1.0).  
Version 2.0.x depends on Ionic (>=7.0.0), Angular (>=16.0.0) and Swiper (>=8.4.6, <9.0.0).  
Version 1.0.x depends on Ionic (>=6.1.9), Angular (>=15.1.2) and Swiper (>=8.4.6, <9.0.0).  
Version 0.x depends on Ionic 2 to 5. Versions 2.x and below were published as `ionic2-calendar`.

# Usage

## 1. Install the calendar and its dependencies
```
npm install @cxfreeze/ionic-calendar swiper
```

Import the Swiper css in **global.scss**:
```scss
@import 'swiper/css';
```

## 2. Import the calendar component
`CalendarComponent` is standalone: add it to the `imports` of the component that uses it.

``` typescript
import { Component, signal } from '@angular/core';
import { CalendarComponent, CalendarMode, IEvent, ITimeSelected, Step } from '@cxfreeze/ionic-calendar';

@Component({
    selector: 'app-home',
    templateUrl: './home.page.html',
    imports: [CalendarComponent]
})
export class HomePage {
    readonly mode = signal<CalendarMode>('month');
    readonly currentDate = signal(new Date());
    readonly eventSource = signal<IEvent[]>([]);
    readonly step = Step.HalfHour;
    readonly viewTitle = signal('');

    onEventSelected(event: IEvent) { console.log(event.title); }
    onTimeSelected(ev: ITimeSelected) { console.log(ev.selectedTime, ev.events); }
}
```

`NgCalendarModule` still exists for NgModule-based applications but is deprecated, import `CalendarComponent` instead.

## 3. Add the component in the html page

``` html
    <calendar [eventSource]="eventSource()"
        [calendarMode]="mode()"
        [(currentDate)]="currentDate"
        (onEventSelected)="onEventSelected($event)"
        (onTitleChanged)="viewTitle.set($event)"
        (onTimeSelected)="onTimeSelected($event)"
        [step]="step">
    </calendar>
```

`currentDate` supports two-way binding (`[(currentDate)]` with a signal or a plain property). The one-way `[currentDate]` binding combined with `(onCurrentDateChanged)` keeps working.

The calendar uses OnPush change detection and signals internally, so it works in zoneless applications (`provideZonelessChangeDetection()`). As with any OnPush component, give it new references (a new `eventSource` array, a new `Date`) rather than mutating the bound objects, or call [`loadEvents()`](#instance-methods).


# Options

* formatDay    
The format of the date displayed in the month view.    
Default value: 'dd'
* formatDayHeader    
The format of the header displayed in the month view.    
Default value: 'EEE'
* formatDayTitle    
The format of the title displayed in the day view.    
Default value: 'MMMM dd, yyyy'
* formatWeekTitle    
The format of the title displayed in the week view.    
Default value: (version 0.1-0.3) 'MMMM yyyy, Week $n', (version 0.4+) 'MMMM yyyy, \'Week\' w'  
* formatMonthTitle    
The format of the title displayed in the month view.    
Default value: 'MMMM yyyy'
* formatWeekViewDayHeader    
The format of the header displayed in the week view.    
Default value: 'EEE d'
* formatHourColumn    
The format of the hour column displayed in the week and day view.    
Default value: (version 0.1-0.3) 'j', (version 0.4+) 'ha'  
* calendarMode    
The initial mode of the calendar.    
Default value: 'month'

``` html
        <calendar ... [calendarMode]="calendar.mode"></calendar>
```

```typescript
    import { CalendarMode } from '@cxfreeze/ionic-calendar';

    calendar = {
        mode: 'week' as CalendarMode
    };
```

* showEventDetail    
If set to true, when selecting the date in the month view, the events happened on that day will be shown below.    
Default value: true
* startingDayMonth    
Control month view starting from which day.    
Default value: 0 (Sunday)
* startingDayWeek    
Control week view starting from which day.    
Default value: 0 (Sunday)
* allDayLabel    
The text displayed in the allDay column header of week and day view.    
Default value: 'all day'
* noEventsLabel    
The text displayed when there’s no event on the selected date in month view.    
Default value: 'No Events'
* eventSource    
The data source of the calendar, when the eventSource is set, the view will be updated accordingly.    
Default value: null    
The format of the eventSource is described in the [EventSource](#eventsource) section
* queryMode    
If queryMode is set to 'local', when the range or mode is changed, the calendar will use the already bound eventSource to update the view    
If queryMode is set to 'remote', when the range or mode is changed, the calendar will trigger a callback function rangeChanged.    
Users will need to implement their custom loading data logic in this function, and fill it into the eventSource. The eventSource is watched, so the view will be updated once the eventSource is changed.    
Default value: 'local'
* step    
It is used to display the event using more accurate time interval in weekview and dayview. For example, if set to 30, then the event will only occupy half of the row height (If timeInterval option uses default value).   The unit is minute. It can be set to 15 or 30.    
Default value: 60
``` html
    <calendar ... [step]="calendar.step"></calendar>
```

```typescript
    import { Step } from '@cxfreeze/ionic-calendar';

    calendar = {
        step: 30 as Step
    };
```

* timeInterval  
It is used to display the rows using more accurate time interval in weekview and dayview. For example, if set to 30, then the time interval between each row is 30 mins.
The unit is minute. It should be the factor or multiple of 60, which means 60%timeInterval=0 or timeInterval%60=0.  
Default value: 60
``` html
    <calendar ... [timeInterval]="30"></calendar>
```

* autoSelect  
If set to true, the current calendar date will be auto selected when calendar is loaded or swiped in the month and week view.  
Default value: true
* locale  
The locale used to display text in the calendar.  
Check [Localization](#localization) section for more details.  
Default value: undefined (which means the local language)
``` html
    <calendar ... [locale]="calendar.locale"></calendar>
```
``` typescript
    calendar = {
        locale: 'en-GB'
    };
```
* markDisabled    
The callback function used to determine if the time should be marked as disabled.    
``` html
    <calendar ... [markDisabled]="markDisabled"></calendar>
```
``` typescript
    markDisabled = (date: Date) => {
        var current = new Date();
        return date < current;
    };
```
* dateFormatter    
The custom date formatter to transform date to text.    
If the custom date formatter is not set, Angular `formatDate` is used with the format options above.  
Each format method in dateFormatter is optional, if omitted, Angular `formatDate` is used.
``` html
    <calendar ... [dateFormatter]="calendar.dateFormatter"></calendar>
```
``` typescript
    calendar = {
        dateFormatter: {
            formatMonthViewDay: function(date:Date) {
                return date.getDate().toString();
            },
            formatMonthViewDayHeader: function(date:Date) {
                return 'testMDH';
            },
            formatMonthViewTitle: function(date:Date) {
                return 'testMT';
            },
            formatWeekViewDayHeader: function(date:Date) {
                return 'testWDH';
            },
            formatWeekViewTitle: function(date:Date) {
                return 'testWT';
            },
            formatWeekViewHourColumn: function(date:Date) {
                return 'testWH';
            },
            formatDayViewHourColumn: function(date:Date) {
                return 'testDH';
            },
            formatDayViewTitle: function(date:Date) {
                return 'testDT';
            }
        }
    };        
```
* dir  
If set to "rtl", the calendar supports RTL language.  
Default value: ""

* scrollToHour  
Make weekview and dayview scroll to the specific hour after entering to the new view.  
Default value: 0

* preserveScrollPosition  
If set to true, the previous/next views in weekview and dayview will also scroll to the same position as the current active view.  
Default value: false

* lockSwipeToPrev  
If set to true, swiping to previous view is disabled.  
Default value: false
``` html
    <calendar ... [lockSwipeToPrev]="lockSwipeToPrev"></calendar>
```
``` typescript
    onCurrentDateChanged(event:Date) {
        var today = new Date();
        today.setHours(0, 0, 0, 0);
        event.setHours(0, 0, 0, 0);

        if (this.calendar.mode === 'month') {
            if (event.getFullYear() < today.getFullYear() || (event.getFullYear() === today.getFullYear() && event.getMonth() <= today.getMonth())) {
                this.lockSwipeToPrev = true;
            } else {
                this.lockSwipeToPrev = false;
            }
        }
    }
```

* lockSwipeToNext
If set to true, swiping to next view is disabled.  
Default value: false
``` html
    <calendar ... [lockSwipeToNext]="lockSwipeToNext"></calendar>
```
``` typescript
    onCurrentDateChanged(event:Date) {
        var today = new Date();
        today.setHours(0, 0, 0, 0);
        event.setHours(0, 0, 0, 0);

        if (this.calendar.mode === 'month') {
            if (event.getFullYear() > today.getFullYear() || (event.getFullYear() === today.getFullYear() && event.getMonth() >= today.getMonth())) {
                this.lockSwipeToNext = true;
            } else {
                this.lockSwipeToNext = false;
            }
        }
    }
```


* lockSwipes  
If set to true, swiping is disabled.  
Default value: false  

*Note:* only touch swiping is disabled: you can still set currentDate or call the slideNext/slidePrev [methods](#instance-methods) to move the calendar to the previous/next view.
``` html
    <calendar ... [lockSwipes]="lockSwipes"></calendar>
```

* startHour  
Limit the weekview and dayview starts from which hour (0-23).  
Default value: 0
``` html
    <calendar ... startHour="9"></calendar>
```

* endHour  
Limit the weekview and dayview ends until which hour (1-24).  
Default value: 24
``` html
    <calendar ... endHour="19"></calendar>
```

* sliderOptions  
Options to pass to the underlying swiper instance. See https://swiperjs.com/swiper-api#parameters for valid options.  
``` html
    <calendar ... [sliderOptions]="sliderOptions"></calendar>
```
``` typescript
    sliderOptions: SwiperOptions = {   // import { SwiperOptions } from 'swiper/types';
        spaceBetween: 10,
        threshold: 50
    };
```

* `dayviewShowCategoryView`    
Determines if show dayview with category    
Type: `boolean`    
Default value: `false`    


* `dayviewCategorySource`    
Determines the source the category names so that events with corresponding category will display accordingly. If events are not assigned with category, they will NOT be placed in the category view.    
Type: `Set<string>`    
Default value: `null`    
``` html
    <calendar ... [dayviewCategorySource]="calendar.dayviewCategorySource"></calendar>
```
``` typescript
    calendar = {
        dayviewCategorySource: new Set<string>(['Alice', 'Bob', 'Charlie'])
    };
```

# Callback
* onCurrentDateChanged    
The callback function triggered when the date that is currently viewed changes.
``` html
    <calendar ... (onCurrentDateChanged)="onCurrentDateChanged($event)"></calendar>
```
``` typescript
    onCurrentChanged = (ev: Date) => {
        console.log('Currently viewed date: ' + ev);
    };
```
* onRangeChanged    
The callback function triggered when the range or mode is changed if the **queryMode** is set to '**remote**'    
The ev parameter contains two fields, startTime and endTime.
``` html
    <calendar ... (onRangeChanged)="onRangeChanged($event)"></calendar>
```
``` typescript
    onRangeChanged = (ev: { startTime: Date, endTime: Date }) => {
        Events.query(ev, (events) => {
            this.eventSource = events;
        });
    };
```
* onEventSelected    
The callback function triggered when an event is clicked
``` html
    <calendar ... (onEventSelected)="onEventSelected($event)"></calendar>
```
``` typescript
    onEventSelected = (event) => {
        console.log(event.title);
    };
```
* onTimeSelected    
The callback function triggered when a time slot is selected.    
The ev parameter (`ITimeSelected`) contains the fields selectedTime, events (the events of the selected day in the month view, of the selected slot in the week and day views) and disabled.  
In the week and day views it also contains backgroundEvents, the [background events](#background-events) covering the selected slot, and category in the day category view.
``` html
    <calendar ... (onTimeSelected)="onTimeSelected($event)"></calendar>
```
``` typescript
    onTimeSelected = (ev: ITimeSelected) => {
        console.log('Selected time: ' + ev.selectedTime + ', hasEvents: ' + (ev.events !== undefined && ev.events.length !== 0) + ', disabled: ' + ev.disabled);
    };
```
* onDayHeaderSelected    
The callback function triggered when a day header is selected in week view.    
The ev parameter contains three fields, selectedTime, events and disabled, if there's no event at the selected time, the events field will be either undefined or empty array
``` html
    <calendar ... (onDayHeaderSelected)="onDayHeaderSelected($event)"></calendar>
```
``` typescript
    onDayHeaderSelected = (ev: ITimeSelected) => {
        console.log('Selected day: ' + ev.selectedTime + ', hasEvents: ' + (ev.events !== undefined && ev.events.length !== 0) + ', disabled: ' + ev.disabled);
    };
```
* onTitleChanged    
The callback function triggered when the view title is changed. The title is emitted in a microtask after the view is updated.
``` html
    <calendar ... (onTitleChanged)="onViewTitleChanged($event)"></calendar>
```
``` typescript
    onViewTitleChanged = (title: string) => {
        this.viewTitle = title;
    };
```
# View Customization Option
There are two ways to customize the look and feel. If you just want to simply change the color or size of certain element, you could override the styles of the predefined css classes. **CSS Customization** section lists some important css classes. If you need to change the layout of certain element, you could refer to the **Template Customization** part.

## CSS Customization  
The customized styles should be added in global.scss. Just adding in each components css file may not work due to the View Encapsulation.

* monthview-primary-with-event  
The date that is in current month and having events

* monthview-secondary-with-event  
The date that is in previous/next month and having events

* monthview-selected  
The selected date

* monthview-current  
The current date

* monthview-disabled  
The disabled date

* weekview-with-event  
The date having events, applied to the day header in week view (background events don't count)

* weekview-current  
The current date, applied to the day header in week view

* weekview-selected  
The selected date, applied to the day header in week view

* weekview-allday-label  
Applied to the all day label in week view

* dayview-allday-label  
Applied to the all day label in day view

* calendar-hour-column  
Applied to the hour column in both weekview and day view

* dayview-category-header  
Applied to the category section in day view

* dayview-category-header-item  
Applied to the category header item in day view

* calendar-background-event  
Applied to the positioned container of a [background event](#background-events) in week and day view

* calendar-background-event-inner  
Applied to the content of the default background event template, colored with the `--calendar-background-event-color` variable (the event's `color`)

## Template Customization  

Note: For any css class appear in the customized template, you need to specify the styles by yourself. The styles defined in the calendar component won’t be applied because of the view encapsulation. All the context types are exported by the package (`import type { IDisplayEventTemplateContext } from '@cxfreeze/ionic-calendar'`).   

* monthviewDisplayEventTemplate    
Type: TemplateRef\<IMonthViewDisplayEventTemplateContext\>    
The template provides customized view for event displayed in the active monthview
``` html
    <ng-template #monthviewDisplayEventTemplate let-view="view" let-row="row" let-col="col">
        {{view.dates[row*7+col].label}}
    </ng-template>

    <calendar ... [monthviewDisplayEventTemplate]="monthviewDisplayEventTemplate"></calendar>
```
* monthviewInactiveDisplayEventTemplate    
Type: TemplateRef\<IMonthViewDisplayEventTemplateContext\>    
The template provides customized view for event displayed in the inactive monthview
``` html
    <ng-template #monthviewInactiveDisplayEventTemplate let-view="view" let-row="row" let-col="col">
        {{view.dates[row*7+col].label}}
    </ng-template>

    <calendar ... [monthviewInactiveDisplayEventTemplate]="monthviewInactiveDisplayEventTemplate"></calendar>
```
* monthviewEventDetailTemplate    
Type: TemplateRef\<IMonthViewEventDetailTemplateContext\>    
The template provides customized view for event detail section in the monthview
``` html
    <ng-template #monthviewEventDetailTemplate let-showEventDetail="showEventDetail" let-selectedDate="selectedDate" let-noEventsLabel="noEventsLabel">
    ... 
    </ng-template>

    <calendar ... [monthviewEventDetailTemplate]="monthviewEventDetailTemplate"></calendar>
```
* weekviewHeaderTemplate  
Type: TemplateRef\<IDisplayWeekViewHeader\>     
The template provides customized view for day header in the weekview 
``` html 
    <ng-template #weekviewHeaderTemplate let-viewDate="viewDate"> 
        <div class="custom-day-header"> {{ viewDate.dayHeader }} </div> 
    </ng-template> 
 
    <calendar ... [weekviewHeaderTemplate]="weekviewHeaderTemplate"></calendar>
```
* weekviewAllDayEventTemplate  
Type: TemplateRef\<IDisplayAllDayEventTemplateContext\>    
The template provides customized view for all day event in the weekview
``` html
    <ng-template #weekviewAllDayEventTemplate let-displayEvent="displayEvent">
        <div class="calendar-event-inner">{{displayEvent.event.title}}</div>
    </ng-template>

    <calendar ... [weekviewAllDayEventTemplate]="weekviewAllDayEventTemplate"></calendar>
```
* weekviewNormalEventTemplate  
Type: TemplateRef\<IDisplayEventTemplateContext\>    
The template provides customized view for normal event in the weekview

``` html
    <ng-template #weekviewNormalEventTemplate let-displayEvent="displayEvent">
        <div class="calendar-event-inner">{{displayEvent.event.title}}</div>
    </ng-template>

    <calendar ... [weekviewNormalEventTemplate]="weekviewNormalEventTemplate"></calendar>
```

* weekviewBackgroundEventTemplate  
Type: TemplateRef\<IDisplayEventTemplateContext\>  
The template provides customized view for [background events](#background-events) in the weekview. It is rendered inside an absolutely positioned container that already has the right top and height.

``` html
    <ng-template #weekviewBackgroundEventTemplate let-displayEvent="displayEvent">
        <div class="my-working-hours">{{displayEvent.event.title}}</div>
    </ng-template>

    <calendar ... [weekviewBackgroundEventTemplate]="weekviewBackgroundEventTemplate"></calendar>
```

* dayviewCategoryItemTemplate  
Type: TemplateRef\<IDayViewCategoryItemTemplateContext\>  
The template provides customized view for the category header items in the day view (the context holds the category name)
``` html
    <ng-template #dayviewCategoryItemTemplate let-category="category">
        {{ category }}
    </ng-template>

    <calendar ... [dayviewCategoryItemTemplate]="dayviewCategoryItemTemplate"></calendar>
```

* dayviewAllDayEventTemplate  
Type: TemplateRef\<IDisplayAllDayEventTemplateContext\>    
The template provides customized view for all day event in the dayview
``` html
    <ng-template #dayviewAllDayEventTemplate let-displayEvent="displayEvent">
        <div class="calendar-event-inner">{{displayEvent.event.title}}</div>
    </ng-template>

    <calendar ... [dayviewAllDayEventTemplate]="dayviewAllDayEventTemplate"></calendar>
```

* dayviewNormalEventTemplate  
Type: TemplateRef\<IDisplayEventTemplateContext\>    
The template provides customized view for normal event in the dayview

``` html
    <ng-template #dayviewNormalEventTemplate let-displayEvent="displayEvent">
        <div class="calendar-event-inner">{{displayEvent.event.title}}</div>
    </ng-template>

    <calendar ... [dayviewNormalEventTemplate]="dayviewNormalEventTemplate"></calendar>
```

* dayviewBackgroundEventTemplate  
Type: TemplateRef\<IDisplayEventTemplateContext\>  
The template provides customized view for [background events](#background-events) in the dayview, same as weekviewBackgroundEventTemplate.

``` html
    <ng-template #dayviewBackgroundEventTemplate let-displayEvent="displayEvent">
        <div class="my-working-hours">{{displayEvent.event.title}}</div>
    </ng-template>

    <calendar ... [dayviewBackgroundEventTemplate]="dayviewBackgroundEventTemplate"></calendar>
```

* weekviewAllDayEventSectionTemplate  
Type: TemplateRef\<IWeekViewAllDayEventSectionTemplateContext\>    
The template provides customized view for all day event section (table part) in the weekview

``` html
        <ng-template #weekviewAllDayEventSectionTemplate let-day="day" let-eventTemplate="eventTemplate">
            <div [ngClass]="{'calendar-event-wrap': day.events}" *ngIf="day.events"
                 [ngStyle]="{height: 25*day.events.length+'px'}">
                <div *ngFor="let displayEvent of day.events" class="calendar-event" tappable
                     (click)="onEventSelected(displayEvent.event)"
                     [ngStyle]="{top: 25*displayEvent.position+'px', width: 100*(displayEvent.endIndex-displayEvent.startIndex)+'%', height: '25px'}">
                    <ng-template [ngTemplateOutlet]="eventTemplate"
                                 [ngTemplateOutletContext]="{displayEvent:displayEvent}">
                    </ng-template>
                </div>
            </div>
        </ng-template>

        <calendar ... [weekviewAllDayEventSectionTemplate]="weekviewAllDayEventSectionTemplate"></calendar>
```

* weekviewNormalEventSectionTemplate  
Type: TemplateRef\<IWeekViewNormalEventSectionTemplateContext\>    
The template provides customized view for normal event section (table part) in the weekview

``` html
        <ng-template #weekviewNormalEventSectionTemplate let-tm="tm" let-hourParts="hourParts" let-eventTemplate="eventTemplate">
            <div [ngClass]="{'calendar-event-wrap': tm.events}" *ngIf="tm.events">
                <div *ngFor="let displayEvent of tm.events" class="calendar-event" tappable
                     (click)="onEventSelected(displayEvent.event)"
                     [ngStyle]="{top: (37*displayEvent.startOffset/hourParts)+'px',left: 100/displayEvent.overlapNumber*displayEvent.position+'%', width: 100/displayEvent.overlapNumber+'%', height: 37*(displayEvent.endIndex -displayEvent.startIndex - (displayEvent.endOffset + displayEvent.startOffset)/hourParts)+'px'}">
                    <ng-template [ngTemplateOutlet]="eventTemplate"
                                 [ngTemplateOutletContext]="{displayEvent:displayEvent}">
                    </ng-template>
                </div>
            </div>
        </ng-template>

        <calendar ... [weekviewNormalEventSectionTemplate]="weekviewNormalEventSectionTemplate"></calendar>
```

* dayviewAllDayEventSectionTemplate  
Type: TemplateRef\<IDayViewAllDayEventSectionTemplateContext\>    
The template provides customized view for all day event section (table part) in the dayview

``` html
        <ng-template #dayviewAllDayEventSectionTemplate let-allDayEvents="allDayEvents" let-eventTemplate="eventTemplate">
            <div *ngFor="let displayEvent of allDayEvents; let eventIndex=index"
                 class="calendar-event" tappable
                 (click)="onEventSelected(displayEvent.event)"
                 [ngStyle]="{top: 25*eventIndex+'px',width: '100%',height:'25px'}">
                <ng-template [ngTemplateOutlet]="eventTemplate"
                             [ngTemplateOutletContext]="{displayEvent:displayEvent}">
                </ng-template>
            </div>
        </ng-template>

        <calendar ... [dayviewAllDayEventSectionTemplate]="dayviewAllDayEventSectionTemplate"></calendar>
```

* dayviewNormalEventSectionTemplate  
Type: TemplateRef\<IDayViewNormalEventSectionTemplateContext\>    
The template provides customized view for normal event section (table part) in the dayview

``` html
        <ng-template #dayviewNormalEventSectionTemplate let-tm="tm" let-hourParts="hourParts" let-eventTemplate="eventTemplate">
            <div [ngClass]="{'calendar-event-wrap': tm.events}" *ngIf="tm.events">
                <div *ngFor="let displayEvent of tm.events" class="calendar-event" tappable
                     (click)="onEventSelected(displayEvent.event)"
                     [ngStyle]="{top: (37*displayEvent.startOffset/hourParts)+'px',left: 100/displayEvent.overlapNumber*displayEvent.position+'%', width: 100/displayEvent.overlapNumber+'%', height: 37*(displayEvent.endIndex -displayEvent.startIndex - (displayEvent.endOffset + displayEvent.startOffset)/hourParts)+'px'}">
                    <ng-template [ngTemplateOutlet]="eventTemplate"
                                 [ngTemplateOutletContext]="{displayEvent:displayEvent}">
                    </ng-template>
                </div>
            </div>
        </ng-template>

        <calendar ... [dayviewNormalEventSectionTemplate]="dayviewNormalEventSectionTemplate"></calendar>
```

* weekviewInactiveAllDayEventSectionTemplate  
Type: TemplateRef\<IWeekViewAllDayEventSectionTemplateContext\>    
The template provides customized view for all day event section (table part) in the inactive weekview

``` html
        <ng-template #weekviewInactiveAllDayEventSectionTemplate let-day="day" let-eventTemplate="eventTemplate">
            <div [ngClass]="{'calendar-event-wrap': day.events}" *ngIf="day.events"
                 [ngStyle]="{height: 25*day.events.length+'px'}">
                <div *ngFor="let displayEvent of day.events" class="calendar-event" tappable
                     (click)="onEventSelected(displayEvent.event)"
                     [ngStyle]="{top: 25*displayEvent.position+'px', width: 100*(displayEvent.endIndex-displayEvent.startIndex)+'%', height: '25px'}">
                    <ng-template [ngTemplateOutlet]="eventTemplate"
                                 [ngTemplateOutletContext]="{displayEvent:displayEvent}">
                    </ng-template>
                </div>
            </div>
        </ng-template>

        <calendar ... [weekviewInactiveAllDayEventSectionTemplate]="weekviewInactiveAllDayEventSectionTemplate"></calendar>
```

* weekviewInactiveNormalEventSectionTemplate  
Type: TemplateRef\<IWeekViewNormalEventSectionTemplateContext\>    
The template provides customized view for normal event section (table part) in the inactive weekview

``` html
        <ng-template #weekviewInactiveNormalEventSectionTemplate let-tm="tm" let-hourParts="hourParts" let-eventTemplate="eventTemplate">
            <div [ngClass]="{'calendar-event-wrap': tm.events}" *ngIf="tm.events">
                <div *ngFor="let displayEvent of tm.events" class="calendar-event" tappable
                     (click)="onEventSelected(displayEvent.event)"
                     [ngStyle]="{top: (37*displayEvent.startOffset/hourParts)+'px',left: 100/displayEvent.overlapNumber*displayEvent.position+'%', width: 100/displayEvent.overlapNumber+'%', height: 37*(displayEvent.endIndex -displayEvent.startIndex - (displayEvent.endOffset + displayEvent.startOffset)/hourParts)+'px'}">
                    <ng-template [ngTemplateOutlet]="eventTemplate"
                                 [ngTemplateOutletContext]="{displayEvent:displayEvent}">
                    </ng-template>
                </div>
            </div>
        </ng-template>

        <calendar ... [weekviewInactiveNormalEventSectionTemplate]="weekviewInactiveNormalEventSectionTemplate"></calendar>
```

* dayviewInactiveAllDayEventSectionTemplate  
Type: TemplateRef\<IDayViewAllDayEventSectionTemplateContext\>    
The template provides customized view for all day event section (table part) in the inactive dayview

``` html
        <ng-template #dayviewInactiveAllDayEventSectionTemplate let-allDayEvents="allDayEvents" let-eventTemplate="eventTemplate">
            <div *ngFor="let displayEvent of allDayEvents; let eventIndex=index"
                 class="calendar-event" tappable
                 (click)="onEventSelected(displayEvent.event)"
                 [ngStyle]="{top: 25*eventIndex+'px',width: '100%',height:'25px'}">
                <ng-template [ngTemplateOutlet]="eventTemplate"
                             [ngTemplateOutletContext]="{displayEvent:displayEvent}">
                </ng-template>
            </div>
        </ng-template>

        <calendar ... [dayviewInactiveAllDayEventSectionTemplate]="dayviewInactiveAllDayEventSectionTemplate"></calendar>
```

* dayviewInactiveNormalEventSectionTemplate  
Type: TemplateRef\<IDayViewNormalEventSectionTemplateContext\>    
The template provides customized view for normal event section (table part) in the inactive dayview

``` html
        <ng-template #dayviewInactiveNormalEventSectionTemplate let-tm="tm" let-hourParts="hourParts" let-eventTemplate="eventTemplate">
            <div [ngClass]="{'calendar-event-wrap': tm.events}" *ngIf="tm.events">
                <div *ngFor="let displayEvent of tm.events" class="calendar-event" tappable
                     (click)="onEventSelected(displayEvent.event)"
                     [ngStyle]="{top: (37*displayEvent.startOffset/hourParts)+'px',left: 100/displayEvent.overlapNumber*displayEvent.position+'%', width: 100/displayEvent.overlapNumber+'%', height: 37*(displayEvent.endIndex -displayEvent.startIndex - (displayEvent.endOffset + displayEvent.startOffset)/hourParts)+'px'}">
                    <ng-template [ngTemplateOutlet]="eventTemplate"
                                 [ngTemplateOutletContext]="{displayEvent:displayEvent}">
                    </ng-template>
                </div>
            </div>
        </ng-template>

        <calendar ... [dayviewInactiveNormalEventSectionTemplate]="dayviewInactiveNormalEventSectionTemplate"></calendar>
```


# EventSource

EventSource is an array of event object which contains at least below fields:

* title    
Type: `string`    

* startTime    
Type: `Date`    
If allDay is set to true, the startTime has to be as a UTC date which time is set to 0:00 AM, because in an allDay event, only the date is considered, the exact time or timezone doesn't matter.    
For example, if an allDay event starting from 2014-05-09, then startTime is

``` javascript
    var startTime = new Date(Date.UTC(2014, 4, 8));
```

* endTime    
Type: `Date`    
If allDay is set to true, the startTime has to be as a UTC date which time is set to 0:00 AM, because in an allDay event, only the date is considered, the exact time or timezone doesn't matter.    
For example, if an allDay event ending to 2014-05-10, then endTime is
``` javascript
    var endTime = new Date(Date.UTC(2014, 4, 9));
```
* allDay    
Type: `boolean`    
Indicates the event is allDay event or regular event

* category (optional)    
Type: `string`    
Indicates which category the event belongs to. If the value is specified but not one of `dayviewCategorySource`, the event will not display in category view.

* background (optional)  
Type: `boolean`  
Displays the event behind the other events in the week and day views. See [Background events](#background-events).

* color (optional)  
Type: `string`  
Any CSS color, used by the default template of the [background events](#background-events).

* hideInWeekAndDay (optional)  
Type: `boolean`  
Hides the event in the week and day views: it is only displayed by the month view. In the week and day views, it is not drawn, doesn't mark the day header, and is not reported by `onTimeSelected`.

**Note** The calendar only watches for the eventSource reference for performance consideration. That means only you manually reassign the eventSource value, the calendar gets notified, and this is usually fit to the scenario when the range is changed, you load a new data set from the backend. In case you want to manually insert/remove/update the element in the eventSource array, you can call [instance method](#instance-methods) ‘loadEvents’ event to notify the calendar manually.

# Background events
Events with `background: true` are drawn behind the other events in the week and day views, typically for working hours, on-call duty or availability.

``` typescript
    eventSource: IEvent[] = [
        // Monday 9:00 - 18:00
        { title: 'Working hours', startTime: new Date(2026, 10, 23, 9), endTime: new Date(2026, 10, 23, 18), allDay: false, background: true },
        // on call the whole Saturday (all-day dates are UTC, see EventSource)
        { title: 'On call', startTime: new Date(Date.UTC(2026, 10, 28)), endTime: new Date(Date.UTC(2026, 10, 29)), allDay: true, background: true },
        // a regular event, drawn on top of the working hours
        { title: 'Meeting', startTime: new Date(2026, 10, 23, 10), endTime: new Date(2026, 10, 23, 11), allDay: false }
    ];
```

* They use the full width of the cell and don't narrow the regular events.  
* They don't capture clicks: clicking them selects the slot below, and `onTimeSelected` reports them in `backgroundEvents`. They don't trigger `onEventSelected`.  
* An all-day background event shades the whole day column instead of appearing in the all-day row.  
* They don't mark the day header with `weekview-with-event`.  
* In the day category view, a background event without category is displayed in every column, a categorized one only in its column.  
* The month view ignores them: they don't mark the days and are not listed in the event detail section.  
* Like the regular events, they are only drawn on the active slide, not on the previous/next slides while swiping.

The default look is a light tinted block, without text, in the event's `color` (any CSS color, `#3a87ad` by default): very transparent inside (15%), a bit less on its left border (60%).

``` typescript
    { title: 'On call', startTime: new Date(Date.UTC(2026, 10, 28)), endTime: new Date(Date.UTC(2026, 10, 29)), allDay: true, background: true, color: '#db6d28' }
```

The default color of all the background events can also be changed with the `--calendar-background-event-color` CSS variable, in your global styles:

``` css
    calendar {
        --calendar-background-event-color: #2ea043;
    }
```

Use `weekviewBackgroundEventTemplate` / `dayviewBackgroundEventTemplate` for anything else, for example to display the title:

``` html
    <ng-template #backgroundTemplate let-displayEvent="displayEvent">
        <div class="background-block" [style.background]="displayEvent.event.color">{{displayEvent.event.title}}</div>
    </ng-template>

    <calendar ... [weekviewBackgroundEventTemplate]="backgroundTemplate" [dayviewBackgroundEventTemplate]="backgroundTemplate"></calendar>
```

# Instance Methods
Get the component instance with `viewChild`:

``` typescript
import { Component, viewChild } from '@angular/core';
import { CalendarComponent, IEvent } from '@cxfreeze/ionic-calendar';

@Component({
    selector: 'app-home',
    templateUrl: './home.page.html',
    imports: [CalendarComponent]
})
export class HomePage {
    private readonly calendar = viewChild.required(CalendarComponent);
    eventSource: IEvent[] = [];

    addEvent(event: IEvent) {
        this.eventSource.push(event);
        this.calendar().loadEvents();
    }

    next() {
        this.calendar().slideNext();
    }
}
```

* loadEvents  
Forces the calendar to reload the events in the eventSource array. This is only necessary when you directly modify the eventSource array instead of assigning a new one.

* slideNext  
Slides the calendar to the next date range.

* slidePrev  
Slides the calendar to the previous date range.

* update  
Updates the underlying Swiper instance (for example after the calendar container was resized).

The inputs are signals: in TypeScript, read them as functions (`this.calendar().currentDate()`, `this.calendar().calendarMode()`). Change them through the template bindings, not by assigning the component properties.

# Localization    
You could use *locale* option to achieve the localization.  
If locale option is not specified, the calendar will use the LOCALE_ID provided by the application.  
By default, the LOCALE_ID is **en-US**. You can override it in the application providers as below. If you pass **undefined**, the LOCALE_ID will be detected using the browser language setting. But using explicit value is recommended, as browser has different level of localization support.    
Note that the event detail section in the month view doesn't support *locale* option, only LOCALE_ID takes effect. This is because it uses DatePipe in html directly. You could easily leverage customized event detail template to switch to other locale. 

``` typescript
import { LOCALE_ID } from '@angular/core';

bootstrapApplication(AppComponent, {
    providers: [
        { provide: LOCALE_ID, useValue: 'zh-CN' }
    ]
});
```

The locale data needs to be registered explicitly as below.
``` typescript
import { registerLocaleData } from '@angular/common';
import localeZh from '@angular/common/locales/zh';
registerLocaleData(localeZh);

```

If you want to change the locale dynamically, you should use *locale* option instead of LOCALE_ID.

# Performance Tuning    
In the CPU profile, the default Intl based localization code occupies a big portion of the execution time. If you don’t need localization on certain parts, you can use the custom dateFormatter to override the date transform method. For example, the date in month view usually doesn’t require localization, you could use below code to just display the date part. If the month view day header doesn’t need to include the date, you could also use a string array containing static labels to save the date calculation.

``` html
<calendar ... [dateFormatter]="calendar.dateFormatter"></calendar>
```
``` typescript
calendar = {
    dateFormatter: {
        formatMonthViewDay: function(date:Date) {
            return date.getDate().toString();
        }            
    }
};
```

# Known issues
* Swiper logs `Swiper Loop Warning: The number of slides is not enough for loop mode` once when the first view is created. The calendar uses 3 looped slides on purpose and navigation works correctly, the warning can be ignored.  
* The calendar sets up Swiper in `afterNextRender`, so it doesn't run during server-side rendering. SSR has not been tested beyond that.

# Common Questions
* My view doesn't update after I change the events  
Answer: The calendar only watches the eventSource reference. Assign a new array, or call the [instance method](#instance-methods) loadEvents after modifying it in place.

* How to switch the calendar to previous/next month programmatically?  
Answer: You can change currentDate to the date in previous/next month. You could also call the instance method slideNext/slidePrev.

* Pull to refresh (`ion-refresher`) and the week/day views  
Answer: The refresher only watches the scroll position of the page. While the user drags a calendar area that is scrolled down (the hour grid), the calendar disables the `ion-refresher` of its `ion-content` until the end of the touch, so scrolling back up doesn't refresh the page. Pulling down when the area is at the top still refreshes. Don't add the `ion-content-scroll-host` class to the calendar: the refresher would then only watch one of the slides.

* Error: Missing locale data  
Answer: Take a look at the Localization section, you need to register the locale data.

* Error: TypeError: event_1.startTime.getTime is not a function  
Answer: This is due to the startTime field of the event object is not a valid Date object. Be aware that different browser has different implementation of new Date() constructor. Some date string format may not be supported. It is recommended to use millisecond or year/month/date parameters.

* Error: How to override css  
Answer: By default, the css applied on each component is view encapsulated, for example, .table-bordered[_ngcontent-jto-c5]. You need to remove the encapsulated part.
```css
.table-bordered[_ngcontent-jto-c5] {
    border: 1px solid #ddd !important;
}
```
