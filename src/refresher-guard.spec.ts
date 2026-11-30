import { guardRefresher, scrolledAncestor } from './refresher-guard';

describe('refresher guard', () => {
    let content: HTMLElement;
    let refresher: HTMLElement & { disabled: boolean };
    let host: HTMLElement;
    let grid: HTMLElement;
    let cell: HTMLElement;
    let release: () => void;

    /** jsdom does not lay out, so scroll positions are faked. */
    const scrollTo = (element: HTMLElement, top: number) =>
        Object.defineProperty(element, 'scrollTop', { configurable: true, get: () => top });

    beforeEach(() => {
        content = document.createElement('ion-content');
        refresher = Object.assign(document.createElement('ion-refresher'), { disabled: false });
        host = document.createElement('calendar');
        grid = document.createElement('div');
        cell = document.createElement('div');
        grid.appendChild(cell);
        host.appendChild(grid);
        content.append(refresher, host);
        document.body.appendChild(content);
        release = guardRefresher(host);
    });

    afterEach(() => {
        release();
        content.remove();
    });

    const touch = (target: Element, type: string) => target.dispatchEvent(new Event(type, { bubbles: true }));

    it('finds the scrolled element between the target and the boundary', () => {
        expect(scrolledAncestor(cell, host)).toBeNull();
        scrollTo(grid, 120);
        expect(scrolledAncestor(cell, host)).toBe(grid);
        scrollTo(host, 50);
        scrollTo(grid, 0);
        expect(scrolledAncestor(cell, host)).toBeNull(); // the boundary itself does not count
    });

    it('disables the refresher during a touch on a scrolled area, then restores it', () => {
        scrollTo(grid, 120);
        touch(cell, 'touchstart');
        expect(refresher.disabled).toBe(true);
        touch(cell, 'touchend');
        expect(refresher.disabled).toBe(false);

        touch(cell, 'mousedown');
        expect(refresher.disabled).toBe(true);
        touch(document.body, 'mouseup'); // released outside the calendar
        expect(refresher.disabled).toBe(false);
    });

    it('lets the refresher work when the calendar is scrolled to the top', () => {
        touch(cell, 'touchstart');
        expect(refresher.disabled).toBe(false);
    });

    it('leaves a refresher disabled by the application alone', () => {
        refresher.disabled = true;
        scrollTo(grid, 120);
        touch(cell, 'touchstart');
        touch(cell, 'touchend');
        expect(refresher.disabled).toBe(true);
    });

    it('does nothing without a refresher, and stops once released', () => {
        refresher.remove();
        scrollTo(grid, 120);
        expect(() => touch(cell, 'touchstart')).not.toThrow();

        content.prepend(refresher);
        release();
        touch(cell, 'touchstart');
        expect(refresher.disabled).toBe(false);
    });
});
