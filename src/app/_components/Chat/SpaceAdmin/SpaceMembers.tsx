'use client'
import Tag from './Tag'
import { RemoveMember } from './MemberForms'
import type { ChatSpaceSubmitters } from './SpaceSubSubmitters'
import type { Form } from '@/components/Form/Declared/Form'
import type { ChatSpaceMemberOverview } from '@/services/chat/spaces/types'
import type { Rule } from '@/services/serviceContract'
import type { ReactNode } from 'react'

type PropTypes<EntryRule extends Rule, ImplementationParams> = {
    submitter: Form.BoundSubmitters<ChatSpaceSubmitters<EntryRule, ImplementationParams>['removeMembers']>,
    spaceId: number,
    members: ChatSpaceMemberOverview[],
    /** The pop-up that adds members. */
    addMembers: ReactNode,
}

export default function SpaceMembers<EntryRule extends Rule, ImplementationParams>({
    submitter,
    spaceId,
    members,
    addMembers,
}: PropTypes<EntryRule, ImplementationParams>) {
    return (
        <section className="flex flex-col gap-2">
            <h2>Medlemmer</h2>
            {addMembers}
            {members.length === 0 && <p className="text-base-content/80 italic">Chatområdet har ingen medlemmer.</p>}
            {members.map(member => {
                const name = `${member.firstname} ${member.lastname}`
                return (
                    <div
                        key={member.id}
                        className="
                            flex flex-row items-center gap-4 py-2 px-4 rounded-round layer
                            [&_form>*:last-child]:mt-0
                        "
                    >
                        <span className="grow truncate">{name}</span>
                        {!member.onHomeserver && <Tag>Venter på chatkonto</Tag>}
                        <RemoveMember submitter={submitter} spaceId={spaceId} userId={member.id} name={name} />
                    </div>
                )
            })}
        </section>
    )
}
