'use client'
import Tag from './Tag'
import { RemoveMember } from './MemberForms'
import { userLib } from '@/services/users/lib'
import type { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { chatSpaceContract } from '@/services/chat/spaces/subservice/contract'
import type { ChatSpaceMemberOverview } from '@/services/chat/spaces/types'
import type { ReactNode } from 'react'

type PropTypes = {
    capability: ClientCapabilities.Of<typeof chatSpaceContract.removeMembers>,
    spaceId: number,
    members: ChatSpaceMemberOverview[],
    /** The pop-up that adds members. */
    addMembers: ReactNode,
}

export default function SpaceMembers({ capability, spaceId, members, addMembers }: PropTypes) {
    return (
        <section className="flex flex-col gap-2">
            <h2>Medlemmer</h2>
            {addMembers}
            {members.length === 0 && <p className="text-base-content/80 italic">Chatområdet har ingen medlemmer.</p>}
            {members.map(member => {
                const name = userLib.fullName(member)
                return (
                    <div
                        key={member.id}
                        className="
                            flex flex-row items-center gap-4 py-2 px-4 rounded-round layer
                            has-[[role=alert]:not(:empty)]:z-1
                        "
                    >
                        <span className="grow truncate">{name}</span>
                        {!member.onHomeserver && <Tag>Venter på chatkonto</Tag>}
                        <RemoveMember capability={capability} spaceId={spaceId} userId={member.id} name={name} />
                    </div>
                )
            })}
        </section>
    )
}
