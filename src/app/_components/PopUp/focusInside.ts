/** Focuses the first element inside another that Tab reaches. */
export function focusFirstIn(container: HTMLElement | null) {
    focusFirstOf(elementsIn(container))
}

/** Focuses the last element inside another that Tab reaches. */
export function focusLastIn(container: HTMLElement | null) {
    focusFirstOf(elementsIn(container).reverse())
}

/** Focuses the first of some elements that takes the focus. What is hidden or disabled does not take it. */
function focusFirstOf(elements: HTMLElement[]) {
    for (const element of elements) {
        if (element.tabIndex < 0) continue
        element.focus()
        if (document.activeElement === element) return
    }
}

function elementsIn(container: HTMLElement | null) {
    return Array.from(container?.querySelectorAll('*') ?? []).filter(element => element instanceof HTMLElement)
}
