/** Minimal shape of `ion-refresher` used here, so that the guard does not depend on Ionic's typings. */
interface RefresherElement extends HTMLElement {
    disabled: boolean;
}

const START_EVENTS = ['touchstart', 'mousedown'] as const;
const END_EVENTS = ['touchend', 'touchcancel', 'mouseup'] as const;

/** The first element from `target` up to `boundary` (excluded) that is scrolled down, if any. */
export function scrolledAncestor(target: EventTarget | null, boundary: Element): HTMLElement | null {
    for (let node = target instanceof Element ? target : null; node && node !== boundary; node = node.parentElement) {
        if (node instanceof HTMLElement && node.scrollTop > 0) {
            return node;
        }
    }
    return null;
}

/**
 * Keeps the page's `ion-refresher` from starting while the user drags a calendar area that is
 * scrolled down (week/day hour grid, all-day row): the refresher only watches the scroll position
 * of the `ion-content`, so pulling down to scroll back up inside the calendar would refresh the page.
 *
 * The refresher is disabled from the start of the touch (the listener on `host` runs before the
 * refresher's own one on the enclosing `ion-content`) until its end. A refresher already disabled
 * by the application is left alone. Returns the cleanup function.
 */
export function guardRefresher(host: HTMLElement): () => void {
    const onStart = (event: Event) => {
        const refresher = host.closest('ion-content')?.querySelector<RefresherElement>('ion-refresher');
        if (!refresher || refresher.disabled || !scrolledAncestor(event.target, host)) {
            return;
        }
        refresher.disabled = true;
        const restore = () => {
            refresher.disabled = false;
            END_EVENTS.forEach(type => window.removeEventListener(type, restore, true));
        };
        END_EVENTS.forEach(type => window.addEventListener(type, restore, true));
    };
    START_EVENTS.forEach(type => host.addEventListener(type, onStart, { passive: true }));
    return () => START_EVENTS.forEach(type => host.removeEventListener(type, onStart));
}
