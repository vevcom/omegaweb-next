import { revueMainLink } from '@/app/(revue)/_lib/revueMainLink'
import RevueGroupMetaForms from '@/app/(revue)/_components/RevueGroupMetaForms'
import { UpdateRevueGroupSubmitter } from '@/app/(revue)/_components/RevueGroupSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PopUp from '@/components/PopUp/PopUp'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faGear } from '@fortawesome/free-solid-svg-icons'
import type { RevueGroupType } from '@/prisma-generated-pn-types'

type PropTypes = {
    group: { id: number, name: string, type: RevueGroupType },
    /** Whether its sub group is pensioned. A committee's pension is its own. */
    pensioned: boolean,
    revue: { year: number, released: boolean },
}

export default function RevueGroupSettings({ group, pensioned, revue }: PropTypes) {
    const popUpKey = `RevueGroupSettings${group.id}`

    return (
        <Form.Editable submitter={Submitter.bind(UpdateRevueGroupSubmitter, { authorizerData: { pensioned } })}>
            <PopUp
                popUpKey={popUpKey}
                showButtonClass="
                    p-2 text-base-content/80 bg-transparent border-none cursor-pointer
                    hover:text-base-content
                "
                showButtonContent={<FontAwesomeIcon icon={faGear} />}
                ariaLabel={`Innstillinger for ${group.name}`}
            >
                <RevueGroupMetaForms
                    group={group}
                    pensioned={pensioned}
                    closePopUpOnSuccess={popUpKey}
                    shownIn={{ year: revue.year }}
                    hrefAfterDestroy={revueMainLink(revue).href}
                />
            </PopUp>
        </Form.Editable>
    )
}
