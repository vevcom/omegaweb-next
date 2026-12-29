'use client'
import GroupFrame from './GroupFrame'
import { MigrateGroupSubmitter } from './GroupMigrationSubmitters'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import Checkbox from '@/components/UI/Checkbox'
import { useState } from 'react'
import type { GroupFrameProps } from './GroupFrame'
import type { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { groupMigrationContract } from '@/services/groups/subservice/contract'

type MigrateGroupCandidate = {
    userId: number,
    name: string,
    title: string,
    /**
     * Whether the member administers the group in the order it is leaving. It seeds the admin tick
     * for the new order, so keeping everyone as they are is the default.
     */
    admin: boolean,
}

type MigrationProps = {
    groupId: number,
    /**
     * The order the group itself is in. When it is behind the current omega order the group needs
     * migrating; when it has caught up there is nothing to do.
     */
    groupOrder: number,
    currentOmegaOrder: number,
    /**
     * The active members of the group's current order - the people who may be carried over.
     */
    candidates: MigrateGroupCandidate[],
}

/**
 * Migrates one group up to the current omega order, carrying over the members that are ticked and
 * making the ones ticked as admin administer it in the new order.
 *
 * Everyone's membership of the old order is deactivated either way; the ticked members additionally
 * get a fresh active membership of the new order. Its capability is the group type's of
 * `groupMigrationContract.migrateGroup`, which decides who may do this and so who is shown it, in its frame.
 */
export default function MigrateGroup({ capability, frame, ...migration }: MigrationProps & {
    capability: ClientCapabilities.Of<typeof groupMigrationContract.migrateGroup>,
    frame: GroupFrameProps,
}) {
    const submitter = Submitter.setCapability(MigrateGroupSubmitter, capability)

    return (
        <Form.Allowed submitter={submitter}>
            <GroupFrame {...frame}>
                <Migration submitter={submitter} {...migration} />
            </GroupFrame>
        </Form.Allowed>
    )
}

function Migration({
    submitter,
    groupId,
    groupOrder,
    currentOmegaOrder,
    candidates,
}: MigrationProps & { submitter: Submitter.WithCapability<typeof MigrateGroupSubmitter> }) {
    const pickText = usePickText()
    // Keyed by user: present means kept, and the value is whether they administer the new order.
    const [keep, setKeep] = useState<Map<number, boolean>>(new Map())

    if (groupOrder >= currentOmegaOrder) {
        return (
            <div className="flex flex-col gap-2">
                <p className="text-success">{pickText(texts.needsNoMigration(groupOrder))}</p>
            </div>
        )
    }

    const toggleKeep = (candidate: MigrateGroupCandidate) => setKeep(current => {
        const next = new Map(current)
        if (next.has(candidate.userId)) {
            next.delete(candidate.userId)
        } else {
            next.set(candidate.userId, candidate.admin)
        }
        return next
    })

    const toggleAdmin = (userId: number) => setKeep(current => {
        if (!current.has(userId)) return current
        const next = new Map(current)
        next.set(userId, !next.get(userId))
        return next
    })

    const kept = Array.from(keep, ([userId, admin]) => ({ userId, admin }))
    const admins = kept.filter(member => member.admin)
    // The group needs someone to administer it in the new order. A group whose old order has no
    // members cannot provide one, so there the rule does not apply - the service agrees.
    const missingAdmin = candidates.length > 0 && admins.length === 0

    return (
        <div className="flex flex-col gap-2">
            <p className="text-base-content/80 max-w-[70ch]">
                {pickText(texts.howToMigrate(groupOrder, currentOmegaOrder))}
            </p>

            {candidates.length === 0 ? (
                <p className="text-base-content/80 italic">{pickText(texts.noActiveMembers(groupOrder))}</p>
            ) : (
                <div className="flex flex-col gap-1 max-h-[24em] overflow-y-auto p-2 rounded-round layer">
                    {candidates.map(candidate => (
                        <div className="grid grid-cols-[1fr_auto] items-center gap-4" key={candidate.userId}>
                            <Checkbox
                                name={`keep-${candidate.userId}`}
                                label={`${candidate.name} — ${candidate.title}`}
                                checked={keep.has(candidate.userId)}
                                onChange={() => toggleKeep(candidate)}
                            />
                            {/* Checkbox spreads className onto the input, so the column it sits in
                                is what gets positioned. */}
                            <span>
                                <Checkbox
                                    name={`admin-${candidate.userId}`}
                                    label={texts.administrator}
                                    checked={keep.get(candidate.userId) ?? false}
                                    disabled={!keep.has(candidate.userId)}
                                    onChange={() => toggleAdmin(candidate.userId)}
                                />
                            </span>
                        </div>
                    ))}
                </div>
            )}

            <span className="text-base-content/80 text-s">
                {pickText(texts.carriedOver(kept.length, candidates.length, currentOmegaOrder))}
                {kept.length > 0 && `, ${pickText(texts.asAdmin(admins.length))}`}
            </span>

            {missingAdmin && (
                <p className="text-error text-s">
                    {pickText(texts.adminRequired(currentOmegaOrder))}
                </p>
            )}

            <Form.Form
                submitter={Submitter.bind(submitter, { params: { groupId } })}
                defaultValues={{ keep: kept }}
                refreshOnSuccess
                submitText={`Migrer til orden ${currentOmegaOrder}`}
                confirmation={{
                    confirm: true,
                    text: `Migrere gruppen til orden ${currentOmegaOrder} med ${kept.length} medlem(mer), `
                        + `hvorav ${admins.length} admin? `
                        + 'Medlemskapene i forrige orden blir satt inaktive.'
                }}
            />
        </div>
    )
}
