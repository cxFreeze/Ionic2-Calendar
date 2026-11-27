# Migrating from 3.x to 4.0

Version 4.0 rewrites the calendar for Angular 22: it is a standalone component built on signal inputs and OnPush change detection, and it runs with or without zone.js. Templates written for 3.x keep working in most cases, the breaking changes concern the dependencies and the code that reads the component from TypeScript.

## 1. Update the dependencies

| Package          | 3.x         | 4.0         |
| ---------------- | ----------- | ----------- |
| `@angular/core`, `@angular/common` | >= 19.2.5 | >= 22.0.0 |
| `@ionic/angular` | >= 7.8.6    | >= 9.0.0    |
| `swiper`         | >= 11.0.6   | >= 11.0.6   |
| `rxjs`           | (implicit)  | >= 7.4.0, now a declared peer dependency |

```
npm install @cxfreeze/ionic-calendar@^4.0.0
```

## 2. Import `CalendarComponent` instead of `NgCalendarModule`

`CalendarComponent` is standalone:

```typescript
// before
@NgModule({ imports: [NgCalendarModule] })

// after
@Component({ imports: [CalendarComponent], ... })
```

`NgCalendarModule` still works but is deprecated and will be removed in a future major version.

## 3. Read the inputs as signals in TypeScript

All the inputs are now signal inputs. Code that reads them from the component instance has to call them:

```typescript
// before
const date = this.calendar.currentDate;
// after
const date = this.calendar.currentDate();
```

Inputs can no longer be assigned from TypeScript (`this.calendar.lockSwipes = true` doesn't compile): bind them in the template instead. Template bindings (`[calendarMode]="mode"`) don't change.

`currentDate` is a `model()`, so two-way binding is now possible: `[(currentDate)]="currentDate"`. The `[currentDate]` + `(onCurrentDateChanged)` pair still works.

String attributes are now converted: `showEventDetail="false"` really disables the detail section and `startHour="9"` is a number.

## 4. Outputs are `output()`, not `EventEmitter`

Template bindings (`(onTimeSelected)="..."`) don't change. In TypeScript, `calendar.onTitleChanged.subscribe(...)` still works but returns an `OutputRefSubscription`, and the outputs are no longer RxJS subjects: to use operators, convert them with `outputToObservable()` from `@angular/core/rxjs-interop`.

`onTitleChanged` used to be emitted asynchronously with `setTimeout`. It is now emitted in a microtask, right after the view is updated.

## 5. OnPush change detection

The calendar only re-renders when one of its inputs changes or when it emits an event. Code that relied on the default change detection to show in-place changes has to give the calendar new references:

* Assign a new `eventSource` array, or call `loadEvents()` after modifying the array or the event objects in place.
* Assign a new `Date` to `currentDate` instead of calling `setDate()` on the bound one.
* If a custom template displays data that you mutate in place, use signals or new references.

The calendar now works in zoneless applications (`provideZonelessChangeDetection()`).

## 6. Typed template contexts

The `TemplateRef` types of the event templates now describe the real template context. Only code that types its `TemplateRef` variables explicitly is affected, the templates themselves (`let-displayEvent="displayEvent"`) don't change.

| Input | 3.x | 4.0 |
| ----- | --- | --- |
| `weekviewNormalEventTemplate`, `dayviewNormalEventTemplate` | `TemplateRef<IDisplayEvent>` | `TemplateRef<IDisplayEventTemplateContext>` |
| `weekviewAllDayEventTemplate`, `dayviewAllDayEventTemplate` | `TemplateRef<IDisplayAllDayEvent>` | `TemplateRef<IDisplayAllDayEventTemplateContext>` |
| `dayviewCategoryItemTemplate` | `TemplateRef<string>` | `TemplateRef<IDayViewCategoryItemTemplateContext>` |
| `sliderOptions` | `any` | `SwiperOptions` |

All the public types (`IEvent`, `ITimeSelected`, `IRange`, the template contexts…) are now exported from `@cxfreeze/ionic-calendar`. `IView` is now a union of `IMonthView | IWeekView | IDayView` instead of an empty interface.

## 7. Check your events for a `background` property

Version 4.0 adds [background events](README.md#background-events): an event whose `background` property is truthy is drawn behind the others in the week and day views and ignored by the month view. If your event objects already have a `background` property for another purpose (a color, for example), rename it.

`IWeekViewRow` and `IDayViewRow` have a new `backgroundEvents` array, and `ITimeSelected` a new optional `backgroundEvents` field.

## 8. Accessibility of the default templates

The event blocks of the default templates now have `role="button"` and `tabindex="0"` and can be selected with Enter or Space. Browsers may draw a focus outline on them: style `.calendar-event:focus-visible` in your global styles if needed.
