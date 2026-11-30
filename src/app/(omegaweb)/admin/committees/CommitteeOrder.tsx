'use client'
import { ReorderCommitteesField, ReorderCommitteesSubmitter } from './committeeOrderSubmitters'

type PropTypes = {
    committees: { id: number, name: string }[],
}

export default function CommitteeOrder({ committees }: PropTypes) {
    const names = new Map(committees.map(committee => [committee.id, committee.name]))

    return (
        <ReorderCommitteesSubmitter
            autosave
            errorRoom={false}
            refreshOnSuccess
            defaultValues={{ committeeIds: committees.map(committee => committee.id) }}
        >
            <ReorderCommitteesField
                kind="order"
                name="committeeIds"
                label="Rekkefølge"
                errorRoom={false}
                className="flex flex-col gap-1"
                itemClassName="flex items-center gap-4 py-2 px-4 bg-base-200"
                renderItem={(id, { handle, index }) => (
                    <>
                        {handle}
                        <span className="w-6 text-base-content/80">{index + 1}</span>
                        <span>{names.get(id)}</span>
                    </>
                )}
            />
        </ReorderCommitteesSubmitter>
    )
}
