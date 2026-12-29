'use client'
import { texts } from './texts'
import { usePickText } from '#pickText'
import { AddMembersPopUp } from '@/components/Chat/SpaceAdmin/SpaceAdmin'
import { texts as spaceAdminTexts } from '@/components/Chat/SpaceAdmin/texts'
import Tag from '@/components/Chat/SpaceAdmin/Tag'
import { AddMember, RemoveMember } from '@/components/Chat/SpaceAdmin/MemberForms'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import type { chatSpaceContract } from '@/services/chat/spaces/subservice/contract'
import type { LanguageText } from '@/lib/languages'
import type { ReactNode } from 'react'
import type { CommitteeChatSpacePerson } from '@/services/groups/committees/chatSpace'

/** Placed in the committee's `SpaceAdmin`, given its capabilities of the space. */
type PropTypes = {
    capabilities: ClientCapabilities.Of<typeof chatSpaceContract, 'readAddableUsers' | 'addMembers' | 'removeMembers'>,
    spaceId: number,
    people: CommitteeChatSpacePerson[],
}

const nameOf = (person: CommitteeChatSpacePerson) => `${person.firstname} ${person.lastname}`

export default function ChatSpacePeople({ capabilities, spaceId, people }: PropTypes) {
    const pickText = usePickText()
    const active = people.filter(person => person.standing === 'ACTIVE')
    const inactive = people
        .filter(person => person.standing === 'INACTIVE')
        .sort((one, other) => (other.latestOrder ?? 0) - (one.latestOrder ?? 0))
    const outside = people.filter(person => person.standing === 'OUTSIDE')

    const removeButton = (person: CommitteeChatSpacePerson) =>
        <RemoveMember
            capability={ClientCapabilities.under(capabilities, 'removeMembers')}
            spaceId={spaceId}
            userId={person.id}
            name={nameOf(person)}
        />
    const addButton = (person: CommitteeChatSpacePerson) =>
        <AddMember capability={ClientCapabilities.under(capabilities, 'addMembers')} spaceId={spaceId} userId={person.id} />

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
                <h2>{pickText(texts.activeMembers)}</h2>
                <p className="text-base-content/80">
                    {pickText(texts.activeAreInByThemselves)}
                </p>
                {active.map(person => (
                    <PersonRow key={person.id} name={nameOf(person)}>
                        {activeStatusOf(person)}
                    </PersonRow>
                ))}
            </div>

            {inactive.length > 0 && (
                <div className="flex flex-col gap-2">
                    <h2>{pickText(texts.earlierMembers)}</h2>
                    <p className="text-base-content/80">
                        {pickText(texts.earlierMembersStay)}
                    </p>
                    {inactive.map(person => (
                        <PersonRow key={person.id} name={nameOf(person)} detail={texts.ofOrder(person.latestOrder)}>
                            {person.isInSpace && removeButton(person)}
                            {!person.isInSpace && person.hasChatAccount && addButton(person)}
                            {!person.isInSpace && !person.hasChatAccount && <Tag>{texts.notSignedIn}</Tag>}
                        </PersonRow>
                    ))}
                </div>
            )}

            <div className="flex flex-col gap-2">
                <h2>{pickText(texts.outsideCommittee)}</h2>
                <AddMembersPopUp
                    capabilities={capabilities}
                    spaceId={spaceId}
                    buttonText={texts.inviteFromOutside}
                    whoCanBeAdded={spaceAdminTexts.signedInOnly}
                />
                {outside.map(person => (
                    <PersonRow key={person.id} name={nameOf(person)}>
                        {removeButton(person)}
                    </PersonRow>
                ))}
            </div>
        </section>
    )
}

function activeStatusOf(person: CommitteeChatSpacePerson): ReactNode {
    if (person.isInSpace) return <Tag>{texts.inSpace}</Tag>
    if (person.hasChatAccount) return <Tag>{texts.addedSoon}</Tag>
    return <Tag>{texts.notSignedInYet}</Tag>
}

function PersonRow({ name, detail, children }: { name: string, detail?: LanguageText, children: ReactNode }) {
    const pickText = usePickText()

    return (
        <div className="
            flex flex-row items-center gap-4 py-2 px-4 rounded-round layer
            [&_form>*:last-child]:mt-0
        ">
            <span className="grow truncate">{name}</span>
            {detail && <span className="text-base-content/80 text-s">{pickText(detail)}</span>}
            {children}
        </div>
    )
}
