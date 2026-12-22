import type { ReactNode } from 'react'

const columnsClassNames = {
    1: 'grid-cols-1',
    2: `
        grid-cols-2
        max-mobile:grid-cols-1
    `,
} as const

/** A group of the fields of a form under a legend. Two columns put them side by side, in one column on mobile. */
export default function Section({ legend, columns = 1, children }: {
    legend: string,
    columns?: keyof typeof columnsClassNames,
    children: ReactNode,
}) {
    return <fieldset className={`
        min-w-0 m-0 mb-2 p-0 border-none grid gap-x-4
        [&>legend]:mb-2 [&>legend]:text-l [&>legend]:font-bold
        ${columnsClassNames[columns]}
    `}>
        <legend>{legend}</legend>
        {children}
    </fieldset>
}
