import CreateMailAlias from '@/pageKits/mailServer/components/CreateMailAlias'
import CreateMailingList from '@/pageKits/mailServer/components/CreateMailingList'
import CreateMailAddressExternal from '@/pageKits/mailServer/components/CreateMailAddressExternal'
import MailServerTabs, { mailServerParts } from '@/pageKits/mailServer/components/MailServerTabs'
import ToggleOnlyOwned from '@/pageKits/mailServer/components/ToggleOnlyOwned'
import MailServerTag from '@/pageKits/mailServer/components/MailServerTag'
import { mailServerLinks, mailServerPartArray } from '@/pageKits/mailServer/links'
import { serverPage } from '@/app/ServerPage'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { mailAliasServerCapabilities } from '@/capabilities/mail/alias/serverCapabilities'
import { mailingListServerCapabilities } from '@/capabilities/mail/list/serverCapabilities'
import { mailAddressExternalServerCapabilities } from '@/capabilities/mail/mailAddressExternal/serverCapabilities'
import { CreateMailAliasSubmitter } from '@/pageKits/mailServer/components/MailAliasSubmitters'
import { CreateMailingListSubmitter } from '@/pageKits/mailServer/components/MailingListSubmitters'
import { CreateMailAddressExternalSubmitter } from '@/pageKits/mailServer/components/MailAddressExternalSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import SiteLink from '@/components/SiteLink/SiteLink'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { mailAliasCapabilities } from '@/capabilities/mail/alias/capabilities'
import { mailingListCapabilities } from '@/capabilities/mail/list/capabilities'
import { validMailAddressDomains } from '@/services/mail/domains'
import { DomainContext } from '@/lib/sites/context'
import { Site } from '@/lib/sites/site'
import { QueryParams } from '@/lib/queryParams/queryParams'
import { notFound } from 'next/navigation'
import type { MailServerPagesConfig } from '@/pageKits/mailServer/config'
import type { MailServerPart } from '@/pageKits/mailServer/links'
import type { PageOperationArgs } from '@/app/ServerPage'
import type { ReactNode } from 'react'

// Whether the create form is offered. Who the creator makes the owners is checked when they submit,
// so an empty matrix, which passes everyone, asks about the permissions alone.
const anyOwners = { ownerVisibility: { requirements: [] } }

// What the choice of owners asks for, which decides how wide the aside is.
const ownersFrameClassName = 'mobile:min-w-[295px]'

/**
 * One part of the mail server: its items, and a form creating one more for those who may. Aliases
 * and lists the session owns are tagged, and the listing can be narrowed to them. Owning is passing
 * the owner visibility, so a server admin sees the same as anyone else.
 */
export const mailServerPartPage = (config: MailServerPagesConfig) => {
    const links = mailServerLinks(config)
    return serverPage({
        operation: async ({ params, searchParams, session }: PageOperationArgs<{ filter: string }>) => {
            if (!mailServerPartArray.includes(params.filter as MailServerPart)) notFound()
            const part = params.filter as MailServerPart
            // External addresses have no owners, so there is nothing to narrow them to.
            const onlyOwned = part !== 'mailaddressExternal' && (QueryParams.onlyOwned.decode(searchParams) ?? false)

            const items = await (async () => {
                if (part === 'alias') {
                    const aliases = await mailAliasServerCapabilities.readMany({
                        params: { markOwnedByUserId: session.user?.id },
                    })
                    return aliases.map(alias => (
                        { id: alias.id, label: alias.address, description: alias.description, owned: alias.owned }
                    ))
                }
                if (part === 'mailingList') {
                    const lists = await mailingListServerCapabilities.readMany({
                        params: { markOwnedByUserId: session.user?.id },
                    })
                    return lists.map(list => (
                        { id: list.id, label: list.name, description: list.description, owned: list.owned }
                    ))
                }
                const externals = await mailAddressExternalServerCapabilities.readMany({})
                return externals.map(external => (
                    { id: external.id, label: external.address, description: external.description ?? '', owned: false }
                ))
            })()

            const domains = part === 'alias' ? validMailAddressDomains() : []
            const defaultDomain = part === 'alias' ? DomainContext.mailDomainOf(Site.of(config.defaultDomainOfSite)) : ''

            return {
                part,
                items: onlyOwned ? items.filter(item => item.owned) : items,
                onlyOwned,
                domains,
                defaultDomain,
            }
        },
        capabilities: () => ({
            createAlias: { capability: mailAliasCapabilities.create, authorizerData: anyOwners },
            createMailingList: { capability: mailingListCapabilities.create, authorizerData: anyOwners },
        }),
        metadata: ({ part }) => ({ title: mailServerParts[part].title }),
        render: ({ data: { part, items, onlyOwned, domains, defaultDomain }, allowed }) => <PageWrapper>
            <div className="p-4 flex flex-col gap-4">
                <MailServerTabs config={config} active={part} />
                <p className="text-base-content/80 max-w-[60ch]">{mailServerParts[part].intro}</p>
                {part !== 'mailaddressExternal' && <ToggleOnlyOwned config={config} part={part} onlyOwned={onlyOwned} />}
                <div className="flex flex-row flex-wrap gap-6 items-start">
                    <ul className="flex-[1_1_300px] list-none p-0 m-0 flex flex-col gap-2 max-w-[40rem]">
                        {items.map(item => <li key={item.id}>
                            <SiteLink href={links.node(part, item.id)}
                                className="
                                    flex flex-col gap-1 p-4 rounded-round bg-base-200 text-base-content no-underline
                                    transition-[background-color] duration-300
                                    hover:bg-base-300
                                "
                            >
                                <span className="flex items-center gap-2">
                                    <strong>{item.label}</strong>
                                    {item.owned && <MailServerTag>Eier</MailServerTag>}
                                </span>
                                {item.description && <span className="text-base-content/80 text-[0.9rem]">
                                    {item.description}
                                </span>}
                            </SiteLink>
                        </li>)}
                        {items.length === 0 && <li className="text-base-content/80 italic">
                            {onlyOwned ? 'Du eier ingen enda.' : 'Ingen enda.'}
                        </li>}
                    </ul>
                    {part === 'alias' && <Form.Allowed
                        submitter={Submitter.bind(CreateMailAliasSubmitter, { authorizerData: anyOwners })}
                    >
                        <CreateAside>
                            <div className={ownersFrameClassName}>
                                <WithGroups
                                    when={allowed.createAlias.authorized}
                                    fallback={<Skeleton className="
                                        h-[580px] w-full
                                        mobile:h-[593px]
                                    " />}
                                >
                                    <CreateMailAlias config={config} domains={domains} defaultDomain={defaultDomain} />
                                </WithGroups>
                            </div>
                        </CreateAside>
                    </Form.Allowed>}
                    {part === 'mailingList' && <Form.Allowed
                        submitter={Submitter.bind(CreateMailingListSubmitter, { authorizerData: anyOwners })}
                    >
                        <CreateAside>
                            <div className={ownersFrameClassName}>
                                <WithGroups
                                    when={allowed.createMailingList.authorized}
                                    fallback={<Skeleton className="
                                        h-[503px] w-full
                                        mobile:h-[510px]
                                    " />}
                                >
                                    <CreateMailingList config={config} />
                                </WithGroups>
                            </div>
                        </CreateAside>
                    </Form.Allowed>}
                    {part === 'mailaddressExternal' && <Form.Allowed submitter={CreateMailAddressExternalSubmitter}>
                        <CreateAside><CreateMailAddressExternal config={config} /></CreateAside>
                    </Form.Allowed>}
                </div>
            </div>
        </PageWrapper>,
    })
}

function CreateAside({ children }: { children: ReactNode }) {
    return <aside className="flex-[0_1_20rem] bg-base-200 rounded-[calc(3*var(--rounding))] p-(--card-padding)">
        {children}
    </aside>
}
