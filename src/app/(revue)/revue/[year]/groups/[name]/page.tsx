import RevueGroupSettings from './RevueGroupSettings'
import ManageMembersInEditMode from './ManageMembersInEditMode'
import ManageRevueSubGroupMembers from '@/app/(revue)/_components/ManageRevueSubGroupMembers'
import { revueGroupClientCapabilities } from '@/capabilities/revue/groups/clientCapabilities'
import { revueSubGroupCapabilities } from '@/capabilities/groups/revueSubGroups/capabilities'
import yearFromParam from '@/app/(revue)/revue/[year]/yearFromParam'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'
import { revueLinks } from '@/app/(revue)/links'
import { revueGroupServerCapabilities } from '@/capabilities/revue/groups/serverCapabilities'
import { revueSubGroupServerCapabilities } from '@/capabilities/groups/revueSubGroups/serverCapabilities'
import { groupTypesConfig } from '@/services/groups/constants'
import ArticleSection from '@/components/Cms/ArticleSection/ArticleSection'
import { articleSectionAuthorizerData } from '@/components/Cms/ArticleSection/articleSectionAuthorizerData'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { groupMembersByOrder } from '@/components/Group/groupMembersByOrder'
import SiteLink from '@/components/SiteLink/SiteLink'
import WithGroups from '@/components/Group/WithGroups'
import Skeleton from '@/components/UI/Skeleton'
import { serverPage, withFallback } from '@/app/ServerPage'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowLeft, faArrowRight } from '@fortawesome/free-solid-svg-icons'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ year: string, name: string }>) => {
        const groupParams = { year: yearFromParam(params.year), name: decodeURIComponent(params.name) }
        const group = await revueGroupServerCapabilities.readInRevue({ params: groupParams })
        const memberProfiles = await withFallback(
            revueGroupServerCapabilities.readMemberProfilesInRevue({ params: groupParams }),
            null,
            ['UNAUTHENTICATED', 'UNAUTHORIZED'],
        )
        const managedHere = group.type === 'REVUE_SUB_GROUP' && group.order === group.group.order
        const memberships = managedHere
            ? await withFallback(
                revueSubGroupServerCapabilities.groupType.readMembers({ params: { groupId: group.group.id } }),
                null,
                ['UNAUTHENTICATED', 'UNAUTHORIZED'],
            )
            : null
        const members: { name: string, title: string, username?: string }[] = memberProfiles ?? group.members
        return { group, members, memberships }
    },
    capabilities: ({ group }) => ({
        addMembers: {
            capability: revueSubGroupCapabilities.members.addMembers,
            authorizerData: { groupId: group.group.id, pensioned: group.group.pensioned },
        },
    }),
    metadata: ({ group }) => ({ title: `${group.name} - ${group.revue.name}` }),
    render: ({ data: { group, members, memberships }, allowed }) => {
        const subGroupPensioned = group.type === 'REVUE_SUB_GROUP' && group.group.pensioned

        return (
            <div className="flex flex-col gap-8">
                <div className="flex flex-col gap-4">
                    <div className="flex justify-between items-center">
                        <SiteLink href={revueLinks.revue(group.revue)} className="
                            inline-flex items-center gap-2 text-m
                            [&_svg]:size-[0.85em]!
                        ">
                            <FontAwesomeIcon icon={faArrowLeft} />
                            {group.revue.name}
                        </SiteLink>
                        <RevueGroupSettings group={group} pensioned={subGroupPensioned} revue={group.revue} />
                    </div>
                    <header className="
                        flex flex-col items-start gap-3 p-[clamp(1.25rem,5vw,2.5rem)] rounded-round border-l-4
                        border-accent bg-base-200
                    ">
                        <span className="text-s font-semibold tracking-[0.2em] uppercase text-base-content/80">
                            {groupTypesConfig[group.type].name} · {group.revue.year}
                        </span>
                        <h1 className="
                            font-secondary text-[clamp(2.25rem,7vw,4rem)] font-bold leading-[1.05] text-balance
                            wrap-anywhere
                        ">
                            {group.name}
                        </h1>
                        {group.committee && (
                            <SiteLink
                                to={committeeRoutes.committee(group.committee)}
                                toMainDomainServingSite
                                className="
                                    inline-flex items-center gap-2 text-m
                                    [&_svg]:size-[0.85em]!
                                "
                            >
                                {group.committee.name} på Omegaveven
                                <FontAwesomeIcon icon={faArrowRight} />
                            </SiteLink>
                        )}
                    </header>
                </div>
                <ArticleSection
                    articleSection={group.articleSection}
                    capabilities={ClientCapabilities.bind(
                        ClientCapabilities.under(revueGroupClientCapabilities, 'articleSection'),
                        {
                            implementationParams: { revueGroupId: group.id },
                            authorizerData: articleSectionAuthorizerData({ groupId: group.group.id }),
                        },
                    )}
                />
                <section className="flex flex-col gap-6">
                    <h2 className="font-secondary text-xl">Medlemmer</h2>
                    {members.length > 0 ? (
                        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(13rem,100%),1fr))] gap-4 list-none">
                            {members.map((member, index) => (
                                <li key={index} className="flex flex-col gap-1 p-4 rounded-round bg-base-200">
                                    {member.username ? (
                                        <SiteLink
                                            href={revueLinks.user({ username: member.username })}
                                            className="font-semibold wrap-anywhere"
                                        >
                                            {member.name}
                                        </SiteLink>
                                    ) : <span className="font-semibold wrap-anywhere">{member.name}</span>}
                                    <span className="text-s text-base-content/80">{member.title}</span>
                                </li>
                            ))}
                        </ul>
                    ) : <p className="text-base-content/80">Ingen medlemmer i {group.revue.name}.</p>}
                </section>
                {memberships && (
                    <ManageMembersInEditMode groupId={group.group.id} pensioned={group.group.pensioned}>
                        <WithGroups when={allowed.addMembers.authorized} fallback={<Skeleton className="h-80 w-full" />}>
                            <ManageRevueSubGroupMembers
                                groupId={group.group.id}
                                pensioned={group.group.pensioned}
                                groupOrder={group.group.order}
                                orders={groupMembersByOrder(memberships, group.group.order)}
                            />
                        </WithGroups>
                    </ManageMembersInEditMode>
                )}
            </div>
        )
    },
})

export default page
export { generateMetadata }
