import type { ReactNode } from 'react'

/** The table of the site. One that is wider than its place scrolls sideways inside itself, and the page does not. */
export default function Table({ className = '', children }: { className?: string, children: ReactNode }) {
    // Relative, so what is placed absolutely in a cell scrolls with the table and does not widen the page.
    return <div className="relative my-4 overflow-x-auto rounded-(--gap) shadow-soft">
        <table className={`
            ohma-table m-0!
            ${className}
        `}>
            {children}
        </table>
    </div>
}
