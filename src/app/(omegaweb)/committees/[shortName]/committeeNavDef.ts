import { committeeCapabilities } from '@/capabilities/groups/committees/capabilities'
import { committeeParticipationCapabilities } from '@/capabilities/applications/committeeParticipation/capabilities'
import { defineNavDef } from '@/lib/navDef/navDef'
import { omegaLinks } from '@/app/(omegaweb)/links'
import { faCog, faComments, faHome, faInfo, faScroll, faUsers } from '@fortawesome/free-solid-svg-icons'

/** The pages of a committee, in the order they are shown. */
export function committeeNavDef({ shortName, groupId }: { shortName: string, groupId: number }) {
    const page = <const Key extends string>(key: Key) => ({ key, href: omegaLinks.committeePage({ shortName }, key) })

    return defineNavDef([
        {
            key: 'frontpage',
            name: 'Forside',
            href: omegaLinks.committee({ shortName }),
            icon: faHome,
            needsCapabilities: () => [{ capability: committeeCapabilities.read }],
        },
        {
            ...page('admin'),
            name: 'Innstillinger',
            icon: faCog,
            needsCapabilities: () => [{ allOf: [
                { capability: committeeCapabilities.groupType.readExpanded },
                { capability: committeeCapabilities.groupType.readMembers, authorizerData: { groupId } },
            ] }],
        },
        {
            ...page('application-periods'),
            name: 'Søknadsperioder',
            icon: faScroll,
            needsCapabilities: () => [{
                capability: committeeParticipationCapabilities.readAll,
                authorizerData: { groupId },
            }],
        },
        {
            ...page('members'),
            name: 'Medlemmer',
            icon: faUsers,
            needsCapabilities: () => [
                { capability: committeeCapabilities.groupType.readMembers, authorizerData: { groupId } },
            ],
        },
        {
            ...page('chat'),
            name: 'Chat',
            icon: faComments,
            needsCapabilities: () => [{ capability: committeeCapabilities.readChatSpace, authorizerData: { groupId } }],
        },
        {
            ...page('about'),
            name: 'Om',
            icon: faInfo,
            needsCapabilities: () => [{ capability: committeeCapabilities.readArticle }],
        },
    ])
}
