// Author: Mark Lagodych, xlagodm00

import { ContextMenu } from "radix-ui";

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

export function ContextMenuContent(props: { children: React.ReactNode }) {
    return (
        <ContextMenu.Content className="bg-white border border-gray-300 rounded-md shadow-lg">
            {props.children}
        </ContextMenu.Content>
    );
}

export function ContextMenuItem(props: {
    children: React.ReactNode;
    className?: string;
    onSelect: () => void;
}) {
    const className = props.className ?? "";

    return (
        <ContextMenu.Item
            className={`p-2 rounded-md hover:bg-gray-200 active:bg-gray-400 cursor-pointer ${className}`}
            onSelect={props.onSelect}
        >
            {props.children}
        </ContextMenu.Item>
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
