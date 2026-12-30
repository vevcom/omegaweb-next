'use client'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { flairCapabilities } from '@/capabilities/flairs/capabilities'
import SiteLink from '@/components/SiteLink/SiteLink'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowUpRightFromSquare } from '@fortawesome/free-solid-svg-icons'
import type { ReactNode } from 'react'
import type { AppHref } from '@/lib/sites/href'

export type FlairRow = {
    id: number,
    image: ReactNode,
    name: string,
    colorStyle: { backgroundColor: string },
    editHref: AppHref,
}

const columnClass = {
    colHandle: 'flex-[0_0_calc(4*var(--gap))]',
    colImage: `
        flex-[0_0_100px]
        max-mobile:basis-[72px] max-mobile:min-w-0
        max-mobile:[&>:first-child]:[zoom:0.72]
    `,
    colName: 'flex-[1_1_auto] min-w-0 wrap-anywhere',
    colColor: `
        flex-[0_0_100px] self-stretch
        max-mobile:basis-4
    `,
    colRank: `
        flex-[0_0_calc(6*var(--gap))]
        max-mobile:basis-6
    `,
    colLink: `
        flex-[0_0_140px]
        max-mobile:basis-6
    `,
}

type PropTypes = {
    rows: FlairRow[],
}

const ReorderFlairsSubmitter = Submitter.fromCapability(
    { capability: flairCapabilities.reorder, revertToDefaultsOnError: true },
    ({ Field }) => ({ rows }: PropTypes) => {
        const rowsById = new Map(rows.map(row => [row.id, row]))
        return <Field
            kind="order"
            name="flairIds"
            label="Rangering"
            errorRoom={false}
            className="flex flex-col"
            itemClassName="
                bg-base-200 py-3 px-4 transition-[background-color] duration-300
                max-mobile:px-2
                even:bg-[color-mix(in_srgb,var(--color-base-200),white_3%)]
                hover:bg-base-300
            "
            renderItem={(id, { handle, index }) => {
                const row = rowsById.get(id)
                return row && <FlairTableRow row={row} rank={index + 1} handle={handle} />
            }}
        />
    },
)

/**
 * The flairs in rank order, as a form that saves the order dragged into place by each row's handle.
 * Each row holds forms of its own.
 */
export default function FlairTable({ rows }: PropTypes) {
    return (
        <div
            className="
                w-full my-4 rounded-round overflow-hidden shadow-[var(--boxShadow)_0_1px_3px,var(--boxShadow)_0_1px_2px]
                text-m
                [&_a_svg]:mr-[0.5rem]
            "
            role="table"
        >
            <div
                className="
                    flex items-center gap-2 bg-base-200 text-base-content font-medium py-3 px-4
                    max-mobile:px-2
                "
                role="row"
            >
                <span className={columnClass.colHandle} role="columnheader"></span>
                <span className={columnClass.colImage} role="columnheader">Bilde</span>
                <span className={columnClass.colName} role="columnheader">Navn</span>
                <span className={columnClass.colColor} role="columnheader">
                    <span className="max-mobile:sr-only">Farge</span>
                </span>
                <span className={columnClass.colRank} role="columnheader">
                    <span className="max-mobile:sr-only">Rangering</span>
                </span>
                <span className={columnClass.colLink} role="columnheader">
                    <span className="max-mobile:sr-only">Lenke</span>
                </span>
            </div>
            <Form.Form
                submitter={ReorderFlairsSubmitter}
                autosave
                errorRoom={false}
                refreshOnSuccess
                defaultValues={{ flairIds: rows.map(row => row.id) }}
                props={{ rows }}
            />
        </div>
    )
}

function FlairTableRow({ row, rank, handle }: { row: FlairRow, rank: number, handle: ReactNode }) {
    return (
        <div className="flex items-center gap-2" role="row">
            <span className={columnClass.colHandle} role="cell">{handle}</span>
            <span className={columnClass.colImage} role="cell">{row.image}</span>
            <span className={columnClass.colName} role="cell">{row.name}</span>
            <span className={columnClass.colColor} role="cell" style={row.colorStyle}></span>
            <span className={columnClass.colRank} role="cell">{rank}</span>
            <span className={columnClass.colLink} role="cell">
                <SiteLink href={row.editHref}>
                    <FontAwesomeIcon icon={faArrowUpRightFromSquare} />
                    <span className="max-mobile:sr-only">Rediger</span>
                </SiteLink>
            </span>
        </div>
    )
}
