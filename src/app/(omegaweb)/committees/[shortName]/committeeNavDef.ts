import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { committeeParticipationCapabilities } from '@/capabilities/applications/committeeParticipation/capabilities'
import { defineNavDef } from '@/lib/navDef/navDef'
import { appHref } from '@/lib/sites/href'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { faCog, faComments, faHome, faInfo, faScroll, faUsers } from '@fortawesome/free-solid-svg-icons'

/** The pages of a committee, in the order they are shown. */
export function committeeNavDef({ shortName, groupId }: { shortName: string, groupId: number }) {
    return defineNavDef([
        {
            key: 'frontpage',
            name: 'Forside',
            href: omegaLinks.committee({ shortName }),
            icon: faHome,
            needsCapabilities: () => [{ capability: committeeCapabilities.read }],
        },
        {
            key: 'admin',
            name: 'Innstillinger',
            href: appHref(`/committees/${shortName}/admin`),
            icon: faCog,
            needsCapabilities: () => [{ allOf: [
                { capability: committeeCapabilities.groupType.readExpanded },
                { capability: committeeCapabilities.groupType.readMembers, authorizerData: { groupId } },
            ] }],
        },
        {
            key: 'application-periods',
            name: 'Søknadsperioder',
            href: appHref(`/committees/${shortName}/application-periods`),
            icon: faScroll,
            needsCapabilities: () => [{
                capability: committeeParticipationCapabilities.readAll,
                authorizerData: { groupId },
            }],
        },
        {
            key: 'members',
            name: 'Medlemmer',
            href: appHref(`/committees/${shortName}/members`),
            icon: faUsers,
            needsCapabilities: () => [
                { capability: committeeCapabilities.groupType.readMembers, authorizerData: { groupId } },
            ],
        },
        {
            key: 'chat',
            name: 'Chat',
            href: appHref(`/committees/${shortName}/chat`),
            icon: faComments,
            needsCapabilities: () => [{ capability: committeeCapabilities.readChatSpace, authorizerData: { groupId } }],
        },
        {
            key: 'about',
            name: 'Om',
            href: appHref(`/committees/${shortName}/about`),
            icon: faInfo,
            needsCapabilities: () => [{ capability: committeeCapabilities.readArticle }],
        },
    ])
}
