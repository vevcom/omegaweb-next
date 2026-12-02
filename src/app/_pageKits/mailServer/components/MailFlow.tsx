'use client'
import MailServerTag from './MailServerTag'
import {
    DestroyAliasMailingListRelationField,
    DestroyAliasMailingListRelationSubmitter,
    DestroyMailingListExternalRelationField,
    DestroyMailingListExternalRelationSubmitter,
    DestroyMailingListGroupRelationField,
    DestroyMailingListGroupRelationSubmitter,
    DestroyMailingListUserRelationField,
    DestroyMailingListUserRelationSubmitter,
} from './mailRelationSubmitters'
import { ownersNotKnownHere } from './relationEnds'
import { mailServerLinks } from '@/pageKits/mailServer/links'
import SiteLink from '@/components/SiteLink/SiteLink'
import { Form } from '@/components/Form/Declared/Form'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
    faArrowRightLong, faAt, faEnvelope, faListUl, faUser, faUserGroup, faXmark
} from '@fortawesome/free-solid-svg-icons'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import type { ReactNode } from 'react'
import type { MailFlowObject, MailFlowPaths, MailingListWithOwned, MailListTypes } from '@/services/mail/types'
import type { VisibilityMatrix } from '@/services/visibility/types'

const typeIcons: Record<MailListTypes, IconDefinition> = {
    alias: faAt,
    mailingList: faListUl,
    group: faUserGroup,
    user: faUser,
    mailaddressExternal: faEnvelope,
}

type Chip = {
    type: MailListTypes,
    id: number,
    label: string,
    paths: MailFlowPaths,
    /** What the viewer is to the node, shown as a tag: its owner, or the group's leader. */
    tag?: string,
    /** The form removing the chip's relation to the focused item, with the button inside it. */
    remove?: ReactNode,
}

const ownerTag = (owned: boolean) => (owned ? 'Eier' : undefined)

const removeProps = { submitButton: false, refreshOnSuccess: true, className: 'ml-auto flex-none w-auto!' } as const

type ChipSection = {
    label?: string,
    chips: Chip[],
}

/**
 * The mail flow graphic: every mail follows alias → e-postliste → mottakere, and this renders
 * those three stages with the focused item highlighted. The recipient stage is sectioned by type,
 * and a group stands in for its members - users that are only on a list through a group are not
 * listed. Direct relations to the focused item can be removed right in the graphic. What the
 * viewer owns or leads is tagged, by their memberships alone, so a server admin sees the same.
 */
export default function MailFlow({
    config,
    filter,
    id,
    data,
    owners,
}: {
    config: MailServerPagesConfig,
    filter: MailListTypes,
    id: number,
    data: MailFlowObject,
    /** The owners of the focused alias or list. */
    owners: VisibilityMatrix,
}) {
    const links = mailServerLinks(config)

    // Which relations are removable depends on which item is in focus - only relations directly
    // to the focused item can be removed here, and never ones that follow from a via-path. The cross
    // is shown to whom the rule lets remove the relation, and the server decides with what it reads.
    const aliasChips: Chip[] = data.alias.map(alias => ({
        type: 'alias',
        id: alias.id,
        label: alias.address,
        paths: alias,
        tag: ownerTag(alias.owned),
        remove: (filter === 'mailingList' && alias.direct) && <DestroyAliasMailingListRelationSubmitter
            authorizerData={{ aliasVisibility: ownersNotKnownHere, listVisibility: owners }}
            defaultValues={{ mailingListId: id, mailAliasId: alias.id }}
            {...removeProps}
        >
            <DestroyAliasMailingListRelationField kind="hidden" name="mailingListId" label="E-postliste" />
            <DestroyAliasMailingListRelationField kind="hidden" name="mailAliasId" label="E-postalias" />
            <RemoveButton label={alias.address} />
        </DestroyAliasMailingListRelationSubmitter>,
    }))

    const mailingListChips: Chip[] = data.mailingList.map(list => ({
        type: 'mailingList',
        id: list.id,
        label: list.name,
        paths: list,
        tag: ownerTag(list.owned),
        remove: list.direct && removeFromList(list),
    }))

    const groupChips: Chip[] = data.group.map(group => ({
        type: 'group',
        id: group.id,
        label: group.name,
        paths: group,
        tag: group.admin ? 'Gruppeleder' : undefined,
        remove: (filter === 'mailingList' && group.direct) && <DestroyMailingListGroupRelationSubmitter
            authorizerData={{ listVisibility: owners, groupId: group.id }}
            defaultValues={{ mailingListId: id, groupId: group.id }}
            {...removeProps}
        >
            <DestroyMailingListGroupRelationField kind="hidden" name="mailingListId" label="E-postliste" />
            <DestroyMailingListGroupRelationField kind="hidden" name="groupId" label="Gruppe" />
            <RemoveButton label={group.name} />
        </DestroyMailingListGroupRelationSubmitter>,
    }))

    // A group stands in for its members, so users that are only reached via a group are left
    // out - except the focused user, who must stay visible on their own page.
    const reachedThroughGroupAlone = (user: MailFlowPaths) =>
        !user.direct && user.via.every(viaItem => viaItem.type === 'group')
    const userChips: Chip[] = data.user
        .filter(user => !reachedThroughGroupAlone(user) || (filter === 'user' && user.id === id))
        .map(user => ({
            type: 'user',
            id: user.id,
            label: `${user.firstname} ${user.lastname}`,
            paths: user,
            remove: (filter === 'mailingList' && user.direct) && <DestroyMailingListUserRelationSubmitter
                authorizerData={{ listVisibility: owners, userId: user.id }}
                defaultValues={{ mailingListId: id, userId: user.id }}
                {...removeProps}
            >
                <DestroyMailingListUserRelationField kind="hidden" name="mailingListId" label="E-postliste" />
                <DestroyMailingListUserRelationField kind="hidden" name="userId" label="Bruker" />
                <RemoveButton label={`${user.firstname} ${user.lastname}`} />
            </DestroyMailingListUserRelationSubmitter>,
        }))

    const externalChips: Chip[] = data.mailaddressExternal.map(external => ({
        type: 'mailaddressExternal',
        id: external.id,
        label: external.address,
        paths: external,
        remove: (filter === 'mailingList' && external.direct) && <DestroyMailingListExternalRelationSubmitter
            authorizerData={{ listVisibility: owners }}
            defaultValues={{ mailingListId: id, mailAddressExternalId: external.id }}
            {...removeProps}
        >
            <DestroyMailingListExternalRelationField kind="hidden" name="mailingListId" label="E-postliste" />
            <DestroyMailingListExternalRelationField
                kind="hidden"
                name="mailAddressExternalId"
                label="Ekstern adresse"
            />
            <RemoveButton label={external.address} />
        </DestroyMailingListExternalRelationSubmitter>,
    }))

    /** The form removing a list's relation to the focused alias, external address, user or group. */
    function removeFromList(list: MailingListWithOwned) {
        if (filter === 'alias') {
            return <DestroyAliasMailingListRelationSubmitter
                authorizerData={{ aliasVisibility: owners, listVisibility: ownersNotKnownHere }}
                defaultValues={{ mailAliasId: id, mailingListId: list.id }}
                {...removeProps}
            >
                <DestroyAliasMailingListRelationField kind="hidden" name="mailAliasId" label="E-postalias" />
                <DestroyAliasMailingListRelationField kind="hidden" name="mailingListId" label="E-postliste" />
                <RemoveButton label={list.name} />
            </DestroyAliasMailingListRelationSubmitter>
        }
        if (filter === 'mailaddressExternal') {
            return <DestroyMailingListExternalRelationSubmitter
                authorizerData={{ listVisibility: ownersNotKnownHere }}
                defaultValues={{ mailAddressExternalId: id, mailingListId: list.id }}
                {...removeProps}
            >
                <DestroyMailingListExternalRelationField
                    kind="hidden"
                    name="mailAddressExternalId"
                    label="Ekstern adresse"
                />
                <DestroyMailingListExternalRelationField kind="hidden" name="mailingListId" label="E-postliste" />
                <RemoveButton label={list.name} />
            </DestroyMailingListExternalRelationSubmitter>
        }
        if (filter === 'user') {
            return <DestroyMailingListUserRelationSubmitter
                authorizerData={{ listVisibility: ownersNotKnownHere, userId: id }}
                defaultValues={{ userId: id, mailingListId: list.id }}
                {...removeProps}
            >
                <DestroyMailingListUserRelationField kind="hidden" name="userId" label="Bruker" />
                <DestroyMailingListUserRelationField kind="hidden" name="mailingListId" label="E-postliste" />
                <RemoveButton label={list.name} />
            </DestroyMailingListUserRelationSubmitter>
        }
        if (filter === 'group') {
            return <DestroyMailingListGroupRelationSubmitter
                authorizerData={{ listVisibility: ownersNotKnownHere, groupId: id }}
                defaultValues={{ groupId: id, mailingListId: list.id }}
                {...removeProps}
            >
                <DestroyMailingListGroupRelationField kind="hidden" name="groupId" label="Gruppe" />
                <DestroyMailingListGroupRelationField kind="hidden" name="mailingListId" label="E-postliste" />
                <RemoveButton label={list.name} />
            </DestroyMailingListGroupRelationSubmitter>
        }
        return undefined
    }

    const renderChip = (chip: Chip) => {
        const focused = chip.type === filter && chip.id === id
        const removable = Boolean(chip.remove) && !focused
        const viaLabels = chip.paths.via.map(viaItem => viaItem.label).join(', ')
        // Both paths are named when the node is connected directly and reached through others too.
        const pathsLabel = chip.paths.direct ? `direkte og via ${viaLabels}` : `via ${viaLabels}`

        return <li
            key={`${chip.type}-${chip.id}`}
            className={`
                flex items-center gap-2 py-2 px-3 rounded-round bg-base-300 min-w-0
                ${focused ? 'outline-2 outline-success font-bold' : ''}
            `}
        >
            <FontAwesomeIcon icon={typeIcons[chip.type]} className="text-base-content/80 flex-none" />
            {focused
                ? <span className="text-base-content no-underline wrap-anywhere">{chip.label}</span>
                : <SiteLink
                    className="
                        text-base-content no-underline wrap-anywhere
                        hover:underline
                    "
                    href={links.node(chip.type, chip.id)}
                >
                    {chip.label}
                </SiteLink>
            }
            {chip.tag && <MailServerTag>{chip.tag}</MailServerTag>}
            {chip.paths.via.length > 0 && !focused && <span className="text-[0.8rem] text-base-content/80 italic">
                {pathsLabel}
            </span>}
            {removable && chip.remove}
        </li>
    }

    const renderStage = (title: string, sections: ChipSection[]) => {
        const chipCount = sections.reduce((count, section) => count + section.chips.length, 0)

        return <section className="flex-[1_1_0] min-w-0">
            <h3 className="mt-0 mx-0 mb-2 text-[0.85rem] uppercase tracking-[0.06em] text-base-content/80">{title}</h3>
            {chipCount === 0 && <p className="text-base-content/80 italic m-0">Ingen</p>}
            {sections.filter(section => section.chips.length > 0).map(section => (
                <div key={section.label ?? title} className="[&:not(:first-of-type)]:mt-3">
                    {section.label && <h4
                        className="
                            mt-0 mx-0 mb-1 text-[0.75rem] font-normal uppercase tracking-[0.06em] text-base-content/80
                        "
                    >
                        {section.label}
                    </h4>}
                    <ul className="list-none m-0 p-0 flex flex-col gap-2">
                        {section.chips.map(renderChip)}
                    </ul>
                </div>
            ))}
        </section>
    }

    return <div className="bg-base-200 rounded-[calc(3*var(--rounding))] p-(--card-padding)">
        <div className="
            flex flex-row items-stretch gap-4
            max-mobile:flex-col
        ">
            {renderStage('Alias', [{ chips: aliasChips }])}
            <FontAwesomeIcon
                icon={faArrowRightLong}
                className="
                    self-center text-base-content/80 text-[1.5rem] flex-none
                    max-mobile:rotate-90
                "
            />
            {renderStage('E-postlister', [{ chips: mailingListChips }])}
            <FontAwesomeIcon
                icon={faArrowRightLong}
                className="
                    self-center text-base-content/80 text-[1.5rem] flex-none
                    max-mobile:rotate-90
                "
            />
            {renderStage('Mottakere', [
                { label: 'Grupper', chips: groupChips },
                { label: 'Brukere', chips: userChips },
                { label: 'Eksterne adresser', chips: externalChips },
            ])}
        </div>
    </div>
}

/** The cross of a chip, in the form removing its relation, with the form's error laid over what is below it. */
function RemoveButton({ label }: { label: string }) {
    return <>
        <Form.UnstyledSubmitButton
            className="
                bg-transparent border-none cursor-pointer text-base-content/80 p-1 leading-none
                hover:text-error
            "
            aria-label={`Fjern ${label}`}
        >
            <FontAwesomeIcon icon={faXmark} />
        </Form.UnstyledSubmitButton>
        <Form.SubmitError errorRoom={false} />
    </>
}
