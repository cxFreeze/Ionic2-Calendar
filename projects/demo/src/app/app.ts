import { ChangeDetectionStrategy, Component, computed, signal, viewChild } from '@angular/core';
import {
  IonApp, IonButton, IonButtons, IonContent, IonHeader, IonItem, IonLabel, IonList,
  IonRefresher, IonRefresherContent, IonSegment, IonSegmentButton, IonTitle, IonToggle, IonToolbar,
  RefresherCustomEvent,
} from '@ionic/angular';
import { CalendarComponent, CalendarMode, QueryMode, Step } from '@cxfreeze/ionic-calendar';

interface DemoEvent {
  title: string;
  startTime: Date;
  endTime: Date;
  allDay: boolean;
  background?: boolean;
  /** Used by the custom background template of the demo. */
  color?: string;
}

interface DemoRange {
  startTime: Date;
  endTime: Date;
}

/**
 * Manual test bench for the calendar. Written with signals + OnPush so that it keeps working
 * once the demo is served without zone.js (`ng serve demo -c zoneless`).
 */
@Component({
  selector: 'app-root',
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CalendarComponent,
    IonApp, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonContent,
    IonSegment, IonSegmentButton, IonLabel, IonToggle, IonList, IonItem, IonRefresher, IonRefresherContent,
  ],
})
export class App {
  private readonly calendar = viewChild.required(CalendarComponent);

  readonly step = Step.QuarterHour;
  readonly mode = signal<CalendarMode>('month');
  readonly queryMode = signal<QueryMode>('local');
  readonly currentDate = signal(new Date());
  readonly eventSource = signal<DemoEvent[]>([]);
  readonly title = signal('');
  readonly lockSwipes = signal(false);
  readonly customMonthTemplate = signal(false);
  readonly showBackgroundEvents = signal(true);
  readonly log = signal<string[]>([]);

  /** Working hours and on-call days, displayed behind the events in the week and day views. */
  private readonly backgroundEvents = createBackgroundEvents(new Date());
  readonly displayedEvents = computed(() =>
    this.showBackgroundEvents() ? [...this.backgroundEvents, ...this.eventSource()] : this.eventSource());

  setMode(value: unknown) {
    this.mode.set(value as CalendarMode);
  }

  setQueryMode(remote: boolean) {
    this.queryMode.set(remote ? 'remote' : 'local');
    this.eventSource.set([]);
  }

  loadRandomEvents() {
    this.eventSource.set(createRandomEvents(new Date(), 60));
  }

  clearEvents() {
    this.eventSource.set([]);
  }

  today() {
    this.currentDate.set(new Date());
  }

  slidePrev() {
    this.calendar().slidePrev();
  }

  slideNext() {
    this.calendar().slideNext();
  }

  onCurrentDateChanged(date: Date) {
    this.write('onCurrentDateChanged', date.toDateString());
  }

  onRangeChanged(range: DemoRange) {
    this.write('onRangeChanged', `${range.startTime.toDateString()} → ${range.endTime.toDateString()}`);
    if (this.queryMode() === 'remote') {
      // Simulate a server round-trip: events arrive asynchronously, outside any template event.
      setTimeout(() => this.eventSource.set(createRandomEvents(range.startTime, 40, range)), 300);
    }
  }

  onEventSelected(event: DemoEvent) {
    this.write('onEventSelected', event.title);
  }

  onTimeSelected(ev: { selectedTime: Date; events: unknown[]; backgroundEvents?: DemoEvent[]; disabled: boolean }) {
    const background = ev.backgroundEvents?.length ? `, during: ${ev.backgroundEvents.map(e => e.title).join(' + ')}` : '';
    this.write('onTimeSelected', `${ev.selectedTime.toLocaleString()} (${ev.events.length} events${background}${ev.disabled ? ', disabled' : ''})`);
  }

  onTitleChanged(title: string) {
    this.title.set(title);
    this.write('onTitleChanged', title);
  }

  onRefresh(event: RefresherCustomEvent) {
    this.write('ionRefresh', 'pull to refresh');
    setTimeout(() => event.target.complete(), 500);
  }

  markDisabled = (date: Date) => date.getDay() === 0 && date.getDate() <= 7;

  private write(output: string, detail: string) {
    const time = new Date().toLocaleTimeString();
    this.log.update((lines) => [`${time}  ${output}: ${detail}`, ...lines].slice(0, 30));
  }
}

function createRandomEvents(around: Date, count: number, range?: DemoRange): DemoEvent[] {
  const events: DemoEvent[] = [];
  const start = range ? range.startTime.getTime() : around.getTime() - 30 * 86400000;
  const span = range ? range.endTime.getTime() - range.startTime.getTime() : 60 * 86400000;

  for (let i = 0; i < count; i++) {
    const day = new Date(start + Math.random() * span);
    if (Math.random() < 0.25) {
      const startDay = Math.floor(Math.random() * 3);
      const utcStart = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()));
      events.push({
        title: `All day ${i}`,
        startTime: utcStart,
        endTime: new Date(utcStart.getTime() + (startDay + 1) * 86400000),
        allDay: true,
      });
    } else {
      const startMinute = Math.floor(Math.random() * 24 * 4) * 15;
      const duration = (1 + Math.floor(Math.random() * 8)) * 15;
      const startTime = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, startMinute);
      events.push({
        title: `Event ${i}`,
        startTime,
        endTime: new Date(startTime.getTime() + duration * 60000),
        allDay: false,
      });
    }
  }
  return events;
}

/** Mon–Fri 9:00–18:00 working hours, and an all-day on-call shift every Saturday, ±2 months. */
function createBackgroundEvents(around: Date): DemoEvent[] {
  const events: DemoEvent[] = [];
  for (let offset = -60; offset <= 60; offset++) {
    const day = new Date(around.getFullYear(), around.getMonth(), around.getDate() + offset);
    const weekday = day.getDay();
    if (weekday >= 1 && weekday <= 5) {
      events.push({
        title: 'Working hours',
        startTime: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9),
        endTime: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 18),
        allDay: false,
        background: true,
        color: 'rgba(46, 160, 67, 0.15)',
      });
    } else if (weekday === 6) {
      events.push({
        title: 'On call',
        // All-day events are expressed in UTC midnights.
        startTime: new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())),
        endTime: new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate() + 1)),
        allDay: true,
        background: true,
        color: 'rgba(219, 109, 40, 0.15)',
      });
    }
  }
  return events;
}
