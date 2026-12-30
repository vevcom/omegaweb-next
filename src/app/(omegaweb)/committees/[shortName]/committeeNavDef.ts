import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { committeeParticipationCapabilities } from '@/capabilities/applications/committeeParticipation/capabilities'
import { defineNavDef } from '@/lib/navDef/navDef'
import { committeeRoutes } from '@/app/(omegaweb)/committees/routes'
import { faCog, faComments, faHome, faInfo, faScroll, faUsers } from '@fortawesome/free-solid-svg-icons'

/** The pages of a committee, in the order they are shown. */
export function committeeNavDef({ shortName, groupId }: { shortName: string, groupId: number }) {
    const committee = committeeRoutes.committee({ shortName })

    return defineNavDef([
        {
            key: 'frontpage',
            name: 'Forside',
            href: committee.href,
            icon: faHome,
            needsCapabilities: () => [{ capability: committeeCapabilities.read }],
        },
        {
            key: 'admin',
            href: committee.admin.href,
            name: 'Innstillinger',
            icon: faCog,
            needsCapabilities: () => [{ allOf: [
                { capability: committeeCapabilities.groupType.readExpanded },
                { capability: committeeCapabilities.groupType.readMembers, authorizerData: { groupId } },
            ] }],
        },
        {
            key: 'application-periods',
            href: committee.applicationPeriods.href,
            name: 'Søknadsperioder',
            icon: faScroll,
            needsCapabilities: () => [{
                capability: committeeParticipationCapabilities.readAll,
                authorizerData: { groupId },
            }],
        },
        {
            key: 'members',
            href: committee.members.href,
            name: 'Medlemmer',
            icon: faUsers,
            needsCapabilities: () => [
                { capability: committeeCapabilities.groupType.readMembers, authorizerData: { groupId } },
            ],
        },
        {
            key: 'chat',
            href: committee.chat.href,
            name: 'Chat',
            icon: faComments,
            needsCapabilities: () => [{ capability: committeeCapabilities.readChatSpace, authorizerData: { groupId } }],
        },
        {
            key: 'about',
            href: committee.about.href,
            name: 'Om',
            icon: faInfo,
            needsCapabilities: () => [{ capability: committeeCapabilities.readArticle }],
        },
    ])
}
