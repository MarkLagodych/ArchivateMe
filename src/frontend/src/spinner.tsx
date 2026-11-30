// Author: Mark Lagodych, xlagodm00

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
