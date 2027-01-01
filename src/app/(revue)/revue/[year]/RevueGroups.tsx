import CreateRevueGroup from './CreateRevueGroup'
import { revueYearRoutes } from '@/app/(revue)/revue/[year]/routes'
import { CreateRevueSubGroupSubmitter } from '@/app/(revue)/_components/RevueGroupSubmitters'
import { groupTypesConfig } from '@/services/groups/constants'
import { Form } from '@/components/Form/Form'
import SiteLink from '@/components/SiteLink/SiteLink'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowRight } from '@fortawesome/free-solid-svg-icons'
import type { RevueGroupType } from '@/prisma-generated-pn-types'

type PropTypes = {
    revue: { id: number, year: number },
    groups: { id: number, name: string, type: RevueGroupType, memberCount: number }[],
}

/** The groups of a revue, and the way to add one. Without groups it is there only for those who may add one. */
export default function RevueGroups({ revue, groups }: PropTypes) {
    const groupsSection = (
        <section className="flex flex-col gap-6">
            <h2 className="font-secondary text-xl">Grupper</h2>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(15rem,100%),1fr))] gap-4 list-none">
                {groups.map(group => (
                    <li key={group.id}>
                        <SiteLink
                            to={revueYearRoutes.revue(revue).group(group)}
                            className="
                                group flex items-center gap-4 h-full p-5 rounded-round border-l-4 border-accent
                                bg-base-200 text-base-content no-underline transition-colors
                                hover:bg-base-300 hover:no-underline
                                focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent
                            "
                        >
                            <span className="flex-1 min-w-0">
                                <span className="block font-secondary text-l font-bold wrap-anywhere">
                                    {group.name}
                                </span>
                                <span className="block text-s text-base-content/80">
                                    {groupTypesConfig[group.type].name} · {memberCount(group.memberCount)}
                                </span>
                            </span>
                            <FontAwesomeIcon icon={faArrowRight} className="
                                size-[1em]! text-primary transition-transform
                                group-hover:translate-x-1
                            " />
                        </SiteLink>
                    </li>
                ))}
                <li className="empty:hidden">
                    <CreateRevueGroup revue={{ id: revue.id, year: revue.year }} />
                </li>
            </ul>
        </section>
    )

    return groups.length > 0
        ? groupsSection
        : <Form.Allowed submitter={CreateRevueSubGroupSubmitter}>{groupsSection}</Form.Allowed>
}

function memberCount(count: number) {
    if (count === 0) return 'Ingen medlemmer'
    return count === 1 ? '1 medlem' : `${count} medlemmer`
}
