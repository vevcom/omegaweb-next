'use client'
import Tag from './Tag'
import { RemoveMember } from './MemberForms'
import { texts } from './texts'
import { usePickText } from '#pickText'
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
    const pickText = usePickText()

    return (
        <section className="flex flex-col gap-2">
            <h2>{pickText(texts.members)}</h2>
            {addMembers}
            {members.length === 0 && <p className="text-base-content/80 italic">{pickText(texts.noMembers)}</p>}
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
                        {!member.onHomeserver && <Tag>{texts.waitingForAccount}</Tag>}
                        <RemoveMember capability={capability} spaceId={spaceId} userId={member.id} name={name} />
                    </div>
                )
            })}
        </section>
    )
}
