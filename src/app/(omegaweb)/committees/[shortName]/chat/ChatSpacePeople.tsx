'use client'
import { CommitteeAddMembersPopUp } from './committeeSpaceAdmin'
import Tag from '@/components/Chat/SpaceAdmin/Tag'
import { AddMember, RemoveMember } from '@/components/Chat/SpaceAdmin/MemberForms'
import { Form } from '@/components/Form/Declared/Form'
import type { committeeSpaceAdminSubmitters } from './committeeSpaceAdmin'
import type { ReactNode } from 'react'
import type { CommitteeChatSpacePerson } from '@/services/groups/committees/chatSpace'

/** Placed in the committee's `SpaceAdmin`, given its submitters of the space. */
type PropTypes = {
    submitters: Form.BoundSubmitters<typeof committeeSpaceAdminSubmitters>,
    spaceId: number,
    groupId: number,
    people: CommitteeChatSpacePerson[],
}

const nameOf = (person: CommitteeChatSpacePerson) => `${person.firstname} ${person.lastname}`

export default function ChatSpacePeople({ submitters, spaceId, groupId, people }: PropTypes) {
    const active = people.filter(person => person.standing === 'ACTIVE')
    const inactive = people
        .filter(person => person.standing === 'INACTIVE')
        .sort((one, other) => (other.latestOrder ?? 0) - (one.latestOrder ?? 0))
    const outside = people.filter(person => person.standing === 'OUTSIDE')

    const removeButton = (person: CommitteeChatSpacePerson) =>
        <RemoveMember
            submitter={Form.under(submitters, 'removeMembers')}
            spaceId={spaceId}
            userId={person.id}
            name={nameOf(person)}
        />
    const addButton = (person: CommitteeChatSpacePerson) =>
        <AddMember submitter={Form.under(submitters, 'addMembers')} spaceId={spaceId} userId={person.id} />

    return (
        <section className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
                <h2>Aktive medlemmer</h2>
                <p className="text-base-content/80">
                    Aktive medlemmer av komiteen er med i chatområdet av seg selv, fra de har logget inn på chatten
                    første gang. De kan ikke fjernes her.
                </p>
                {active.map(person => (
                    <PersonRow key={person.id} name={nameOf(person)}>
                        {activeStatusOf(person)}
                    </PersonRow>
                ))}
            </div>

            {inactive.length > 0 && (
                <div className="flex flex-col gap-2">
                    <h2>Tidligere medlemmer</h2>
                    <p className="text-base-content/80">
                        Den som slutter i komiteen blir værende i chatområdet til noen fjerner dem.
                    </p>
                    {inactive.map(person => (
                        <PersonRow key={person.id} name={nameOf(person)} detail={`Orden ${person.latestOrder}`}>
                            {person.isInSpace && removeButton(person)}
                            {!person.isInSpace && person.hasChatAccount && addButton(person)}
                            {!person.isInSpace && !person.hasChatAccount && <Tag>Har ikke logget inn på chatten</Tag>}
                        </PersonRow>
                    ))}
                </div>
            )}

            <div className="flex flex-col gap-2">
                <h2>Utenfor komiteen</h2>
                <CommitteeAddMembersPopUp
                    submitter={Form.under(submitters, 'addMembers')}
                    implementationParams={{ groupId }}
                    authorizerData={{ groupId }}
                    spaceId={spaceId}
                    buttonText="Inviter fra utsiden av komiteen"
                    whoCanBeAdded="Bare de som har logget inn på chatten kan legges til."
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
    if (person.isInSpace) return <Tag>I chatområdet</Tag>
    if (person.hasChatAccount) return <Tag>Legges til om litt</Tag>
    return <Tag>Har ikke logget inn på chatten ennå</Tag>
}

function PersonRow({ name, detail, children }: { name: string, detail?: string, children: ReactNode }) {
    return (
        <div className="
            flex flex-row items-center gap-4 py-2 px-4 rounded-round layer
            [&_form>*:last-child]:mt-0
        ">
            <span className="grow truncate">{name}</span>
            {detail && <span className="text-base-content/80 text-s">{detail}</span>}
            {children}
        </div>
    )
}
