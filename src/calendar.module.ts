import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonItem, IonList } from '@ionic/angular';
import { MonthViewComponent } from './monthview';
import { WeekViewComponent } from './weekview';
import { DayViewComponent } from './dayview';
import { CalendarComponent } from './calendar';
import { initPositionScrollComponent } from './init-position-scroll';

@NgModule({
    declarations: [
        MonthViewComponent, WeekViewComponent, DayViewComponent, CalendarComponent, initPositionScrollComponent
    ],
    // Ionic 9: standalone Ionic components (IonicModule is no longer exported from @ionic/angular).
    imports: [IonItem, IonList, CommonModule],
    exports: [CalendarComponent]
})
export class NgCalendarModule {}
