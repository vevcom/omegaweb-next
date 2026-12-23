import MailFlow from '@/pageKits/mailServer/components/MailFlow'
import EditMailAlias from '@/pageKits/mailServer/components/EditMailAlias'
import EditMailingList from '@/pageKits/mailServer/components/EditMailingList'
import EditMailAddressExternal from '@/pageKits/mailServer/components/EditMailAddressExternal'
import EditUser from '@/pageKits/mailServer/components/EditUser'
import EditGroup from '@/pageKits/mailServer/components/EditGroup'
import MailServerTabs from '@/pageKits/mailServer/components/MailServerTabs'
import { mailServerPartArray } from '@/pageKits/mailServer/links'
import { mailServerCapabilities } from '@/capabilities/mail/serverCapabilities'
import { mailAliasCapabilities } from '@/capabilities/mail/alias/capabilities'
import { mailAliasServerCapabilities } from '@/capabilities/mail/alias/serverCapabilities'
import { mailingListServerCapabilities } from '@/capabilities/mail/list/serverCapabilities'
import { mailAddressExternalServerCapabilities } from '@/capabilities/mail/mailAddressExternal/serverCapabilities'
import { MailListTypeArray } from '@/services/mail/constants'
import { validMailAddressDomains } from '@/services/mail/domains'
import { mailboxesAreAvailable } from '@/lib/mailServerSync/constants'
import { groupServerCapabilities } from '@/capabilities/groups/serverCapabilities'
import { groupTypesReadBy } from '@/services/groups/readExpandedOfAllTypesAuth'
import { flattenExpandedGroups } from '@/services/groups/flattenExpandedGroups'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { serverPage, withFallback } from '@/app/ServerPage'
import { runCapability } from '@/auth/authorizer/capabilities'
import GroupsProvider from '@/contexts/Groups'
import { notFound } from 'next/navigation'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'
import type { MailServerPart } from '@/pageKits/mailServer/links'
import type { PageOperationArgs } from '@/app/ServerPage'
import type { ErrorCode } from '@/services/error'
import type { MailFlowObject, MailListTypes } from '@/services/mail/types'
import type { VisibilityMatrix } from '@/services/visibility/types'

const typeDisplayNames: Record<MailListTypes, string> = {
    alias: 'E-postalias',
    mailingList: 'E-postliste',
    group: 'Gruppe',
    user: 'Bruker',
    mailaddressExternal: 'Ekstern e-postadresse',
}

const traversalReadOfType = {
    alias: mailAliasServerCapabilities.readTraversal,
    mailingList: mailingListServerCapabilities.readTraversal,
    mailaddressExternal: mailAddressExternalServerCapabilities.readTraversal,
    group: mailServerCapabilities.readGroupTraversal,
    user: mailServerCapabilities.readUserTraversal,
} as const satisfies Record<MailListTypes, unknown>

function focusedLabel(filter: MailListTypes, id: number, data: MailFlowObject) {
    if (filter === 'alias') return data.alias.find(alias => alias.id === id)?.address
    if (filter === 'mailingList') return data.mailingList.find(list => list.id === id)?.name
    if (filter === 'mailaddressExternal') return data.mailaddressExternal.find(external => external.id === id)?.address
    if (filter === 'group') return data.group.find(group => group.id === id)?.name
    const user = data.user.find(focusedUser => focusedUser.id === id)
    return user && `${user.firstname} ${user.lastname}`
}

/** Aliases and mailing lists have owners; the matrix is empty for the other nodes, which have no owners to edit. */
function readOwners(filter: MailListTypes, id: number): Promise<VisibilityMatrix> {
    if (filter === 'alias') return mailAliasServerCapabilities.visibility.readMatrix({ implementationParams: { id } })
    if (filter === 'mailingList') {
        return mailingListServerCapabilities.visibility.readMatrix({ implementationParams: { id } })
    }
    return Promise.resolve({ requirements: [] })
}

/** A group or a user is in the flow without a part of its own, so no tab is active on its page. */
function partOf(filter: MailListTypes): MailServerPart | null {
    return mailServerPartArray.find(part => part === filter) ?? null
}

/** One node of the mail flow: how mail reaches it and where it goes on, and the forms changing that. */
export const mailServerNodePage = (config: MailServerPagesConfig) => serverPage({
    operation: async ({ params, session }: PageOperationArgs<{ filter: string, id: string }>) => {
        const filter = MailListTypeArray.find(type => type === params.filter)
        if (!filter) {
            notFound()
        }

        const id = Number(params.id)
        if (!id || id <= 0) {
            notFound()
        }

        // The gate for one with no user, whom the 404 of a node that is not there would tell which ids exist. They
        // have no memberships, so they own no alias, and list them by permission alone.
        if (!session.user) {
            runCapability(session, {
                capability: mailAliasCapabilities.readMany,
                authorizerData: { aliasOwnerVisibilities: [] },
            }).requireAuthorized()
        }

        // What the session may wire: they are offered none of a kind they may not list.
        const refusals: ErrorCode[] = ['UNAUTHORIZED']
        const [
            results, aliases, mailingLists, externalAddresses, allGroupTypes, owners, mailAddress,
        ] = await Promise.all([
            traversalReadOfType[filter]({ params: { id, markOwnedByUserId: session.user?.id } }),
            withFallback(mailAliasServerCapabilities.readMany({ params: {} }), [], refusals),
            withFallback(mailingListServerCapabilities.readMany({ params: {} }), [], refusals),
            withFallback(mailAddressExternalServerCapabilities.readMany({}), [], refusals),
            groupServerCapabilities.readExpandedOfAllTypes({ params: { groupTypes: groupTypesReadBy(session) } }),
            readOwners(filter, id),
            filter === 'alias' ? mailAliasServerCapabilities.mailAddress.read({ implementationParams: { id } }) : null,
        ])

        const domains = filter === 'alias' ? validMailAddressDomains() : []

        const viewerId = session.user?.id
        const ledGroupIds = session.memberships
            .filter(membership => membership.active && membership.admin)
            .map(membership => membership.groupId)

        return {
            filter, id, results, aliases, mailingLists, externalAddresses, allGroupTypes, domains, owners, mailAddress,
            viewerId, ledGroupIds,
        }
    },
    metadata: ({ filter, id, results }) => ({
        title: focusedLabel(filter, id, results) ?? typeDisplayNames[filter],
    }),
    render: ({ data }) => {
        const {
            filter, id, results, aliases, mailingLists, externalAddresses, allGroupTypes, domains, owners, mailAddress,
            viewerId, ledGroupIds,
        } = data

        return <PageWrapper>
            <div className="p-4 flex flex-col gap-4">
                <MailServerTabs config={config} active={partOf(filter)} />
                <p className="m-0 text-base-content/80 text-[0.85rem] uppercase tracking-[0.06em]">
                    {typeDisplayNames[filter]}
                </p>

                <MailFlow config={config} filter={filter} id={id} data={results} owners={owners} />

                <GroupsProvider groups={allGroupTypes}>
                    <div className="flex flex-row flex-wrap items-start gap-4">
                        {filter === 'mailingList' && <EditMailingList
                            config={config}
                            id={id}
                            data={results}
                            mailaliases={aliases}
                            mailAddressExternal={externalAddresses}
                            groups={flattenExpandedGroups(allGroupTypes)}
                            owners={owners}
                            viewerId={viewerId}
                            ledGroupIds={ledGroupIds}
                        />}
                        {filter === 'alias' && mailAddress && <EditMailAlias
                            config={config}
                            id={id}
                            data={results}
                            mailAddress={mailAddress}
                            mailingLists={mailingLists}
                            domains={domains}
                            owners={owners}
                            mailboxes={mailboxesAreAvailable}
                        />}
                        {filter === 'mailaddressExternal' && <EditMailAddressExternal
                            config={config}
                            id={id}
                            data={results}
                            mailingLists={mailingLists}
                        />}
                        {filter === 'user' && <EditUser
                            id={id}
                            data={results}
                            mailingLists={mailingLists}
                        />}
                        {filter === 'group' && <EditGroup
                            id={id}
                            data={results}
                            mailingLists={mailingLists}
                        />}
                    </div>
                </GroupsProvider>
            </div>
        </PageWrapper>
    },
})
