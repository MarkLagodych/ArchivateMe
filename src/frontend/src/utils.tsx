// Author: Mark Lagodych, xlagodm00

/**
 * Useful to open a context menu for the given `trigger` element from a click event
 * that occurred elsewhere.
 * @param e The click event that triggered the context menu.
 * @param trigger The element on which to trigger the context menu.
 *      If null, nothing will happen.
 */
export function openContextMenu(
    e: React.MouseEvent<HTMLButtonElement>,
    trigger: HTMLElement | null,
) {
    e.stopPropagation();

    if (!trigger) {
        return;
    }

    trigger.dispatchEvent(
        new MouseEvent("contextmenu", {
            bubbles: true,
            cancelable: true,
            clientX: e.clientX,
            clientY: e.clientY,
        }),
    );
}

/**
 * @param color Any CSS color specification.
 * @param speed Turns per second.
 */
export function Spinner({ color = "#3b82f6", speed = 1 }) {
    return (
        <div
            className="h-6 w-6 animate-spin rounded-full border-2 border-t-transparent"
            style={{
                borderColor: `${color} ${color} ${color} transparent`,
                animationDuration: `${1 / speed}s`,
            }}
        />
    );
}
