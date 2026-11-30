# Changelog

## Unreleased

### Features
* Background events can be colored with the new `color` property of the event (any CSS color). The default template keeps its transparency: 15% inside, 60% on the left border. The default color, `#3a87ad`, can be changed with the `--calendar-background-event-color` CSS variable.
* New `hideInWeekAndDay` property of the event: the event is hidden in the week and day views (not drawn, not reported by `onTimeSelected`) and only displayed by the month view.

## 4.0.1

### Fixes
* Week and day views inside a page with an `ion-refresher`: pulling down to scroll back up the hour grid no longer refreshes the page. The refresher only starts when the calendar area is scrolled to the top.

### Changes
* The default background event template no longer shows the event title: background events are plain tinted blocks. Use `weekviewBackgroundEventTemplate` / `dayviewBackgroundEventTemplate` to display text.

## 4.0.0 (2026-11-27)

Angular 22 version: standalone, signals, OnPush and zoneless. See the [migration guide](MIGRATION.md) for the breaking changes.

### Breaking changes
* Requires Angular >= 22, Ionic >= 9 and RxJS >= 7.4 (now a declared peer dependency). Swiper >= 11.0.6 is unchanged.
* The inputs are signal inputs: read them as functions from TypeScript (`calendar.currentDate()`), and they can no longer be assigned from TypeScript.
* The outputs use `output()` instead of `EventEmitter`. `onTitleChanged` is emitted in a microtask instead of a `setTimeout`.
* The components use OnPush change detection: in-place changes need new references or `loadEvents()`.
* Typed template contexts: `TemplateRef<IDisplayEventTemplateContext>`, `TemplateRef<IDisplayAllDayEventTemplateContext>`, `TemplateRef<IDayViewCategoryItemTemplateContext>`. `sliderOptions` is typed `SwiperOptions`. `IView` is a union type.
* An event with a truthy `background` property is now displayed as a background event.

### Features
* Standalone `CalendarComponent`. `NgCalendarModule` is kept but deprecated.
* Zoneless support (`provideZonelessChangeDetection()`), tested with and without zone.js.
* Two-way binding on the current date: `[(currentDate)]`.
* Background events (`background: true`): drawn full width behind the other events in the week and day views, for working hours, on-call duty or availability. All-day background events shade whole days, `onTimeSelected` reports them in `backgroundEvents`, and their look can be customized with `weekviewBackgroundEventTemplate` / `dayviewBackgroundEventTemplate`.
* All the public types are exported: `IEvent`, `ITimeSelected`, `IRange`, `IDateFormatter`, the view and template context types.
* Boolean and number inputs accept string attributes (`showEventDetail="false"`, `startHour="9"`).
* The event blocks of the default templates are keyboard accessible (`role="button"`, focusable, Enter/Space to select).

### Fixes
* Day view with categories: the all-day row of the previous/next slides showed the events of the current day.
* The Swiper instances are created after the first render (`afterNextRender`) and no longer run during server-side rendering.

### Known issues
* Swiper logs a "Loop Warning: The number of slides is not enough for loop mode" message once when the first view is created. It is harmless, navigation works correctly.

## 3.0.x
* Angular 19 and Ionic 7.8 support, published as `@cxfreeze/ionic-calendar`.

## 2.x and earlier
Published as `ionic2-calendar`, see the [original repository](https://github.com/twinssbc/Ionic2-Calendar).
