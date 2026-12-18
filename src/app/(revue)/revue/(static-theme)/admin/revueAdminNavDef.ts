import { revueAdminLinks } from './links'
import { mailServerNavCapabilities } from '@/pageKits/mailServer/navCapabilities'
import { defineNavDef } from '@/lib/navDef/navDef'
import { revueCapabilities } from '@/capabilities/revue/capabilities'
import { revueGroupCapabilities } from '@/capabilities/revue/groups/capabilities'
import { faEnvelopesBulk, faMasksTheater, faPeopleGroup } from '@fortawesome/free-solid-svg-icons'

/** The admin pages of the revue site, in the order the sidebar shows them. */
export const revueAdminNavDef = defineNavDef([
    {
        key: 'revues',
        name: 'Revyer',
        href: revueAdminLinks.revues(),
        icon: faMasksTheater,
        needsCapabilities: () => [
            { capability: revueCapabilities.create },
            { capability: revueCapabilities.update },
            { capability: revueCapabilities.destroy },
        ],
    },
    {
        key: 'groups',
        name: 'Grupper',
        href: revueAdminLinks.groups(),
        icon: faPeopleGroup,
        needsCapabilities: () => [{ capability: revueGroupCapabilities.readMany }],
    },
    {
        key: 'mail',
        name: 'E-posttjener',
        href: revueAdminLinks.mail(),
        icon: faEnvelopesBulk,
        needsCapabilities: mailServerNavCapabilities,
    },
])
