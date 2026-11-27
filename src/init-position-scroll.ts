import {
    AfterViewInit,
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    ViewEncapsulation,
    effect,
    inject,
    input,
    output,
    viewChild
} from '@angular/core';

/** Scrollable container that starts at `initPosition` and can report where the user scrolled. */
@Component({
    selector: 'init-position-scroll',
    template: `
        <div #scrollContent class="scroll-content" style="height:100%">
            <ng-content></ng-content>
        </div>
    `,
    styles: [`
        .scroll-content {
            overflow-y: auto;
            overflow-x: hidden;
        }
    `],
    encapsulation: ViewEncapsulation.None,
    changeDetection: ChangeDetectionStrategy.Eager
})
export class initPositionScrollComponent implements AfterViewInit {
    readonly initPosition = input<number>();
    readonly emitEvent = input(false);
    readonly onScroll = output<number>();

    private readonly scrollContent = viewChild.required<ElementRef<HTMLElement>>('scrollContent');
    private readonly destroyRef = inject(DestroyRef);
    private viewReady = false;

    constructor() {
        effect(() => {
            const position = this.initPosition();
            if (this.viewReady && position !== undefined) {
                const element = this.scrollContent().nativeElement;
                if (position !== element.scrollTop) {
                    element.scrollTop = position;
                }
            }
        });
    }

    ngAfterViewInit() {
        const element = this.scrollContent().nativeElement,
            initPosition = this.initPosition();
        this.viewReady = true;

        if (initPosition !== undefined) {
            element.scrollTop = initPosition;
        }

        if (this.emitEvent()) {
            const handler = () => {
                if (this.initPosition() !== element.scrollTop) {
                    this.onScroll.emit(element.scrollTop);
                }
            };
            element.addEventListener('scroll', handler);
            this.destroyRef.onDestroy(() => element.removeEventListener('scroll', handler));
        }
    }
}
