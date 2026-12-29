/** The address of the page shown, without what the visitor has filtered or opened on it. */
export function addressOfPage(): string {
    return window.location.origin + window.location.pathname
}
