'use client'
import { texts } from './texts'
import { Submitter } from '@/components/Submitter/Submitter'
import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'

export const ReorderCommitteesSubmitter = Submitter.fromCapability(
    { capability: committeeCapabilities.reorder, revertToDefaultsOnError: true },
    ({ Field }) => ({ committees }: { committees: { id: number, name: string }[] }) => {
        const names = new Map(committees.map(committee => [committee.id, committee.name]))
        return <Field
            kind="order"
            name="committeeIds"
            label={texts.displayOrder}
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
    },
)
