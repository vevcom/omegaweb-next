/** Focuses the last element inside another that Tab reaches. What is hidden or disabled does not take the focus. */
export function focusLastIn(container: HTMLElement | null) {
    const elements = Array.from(container?.querySelectorAll('*') ?? []).filter(element => element instanceof HTMLElement)
    for (const element of elements.reverse()) {
        if (element.tabIndex < 0) continue
        element.focus()
        if (document.activeElement === element) return
    }
}
