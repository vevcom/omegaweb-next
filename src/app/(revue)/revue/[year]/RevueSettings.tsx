import { revueRoutes } from '@/app/(revue)/routes'
import { revueAdminRoutes } from '@/app/(revue)/revue/(static-theme)/admin/routes'
import RevueMetaForms from '@/app/(revue)/_components/RevueMetaForms'
import { UpdateRevueSubmitter } from '@/app/(revue)/_components/RevueSubmitters'
import { Form } from '@/components/Form/Form'
import PopUp from '@/components/PopUp/PopUp'
import SiteLink from '@/components/SiteLink/SiteLink'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faGear } from '@fortawesome/free-solid-svg-icons'
import type { RevuePalette } from '@/app/(revue)/_lib/revueTheme'

type PropTypes = {
    revue: { id: number, year: number, name: string } & RevuePalette,
}

/** The revue's settings in edit mode. Its update and its destroy have the one authorizer, which decides the gear. */
export default function RevueSettings({ revue }: PropTypes) {
    const popUpKey = `RevueSettings${revue.id}`

    return (
        <Form.Editable submitter={UpdateRevueSubmitter}>
            <PopUp
                popUpKey={popUpKey}
                showButtonClass="
                    p-2 text-base-content/80 bg-transparent border-none cursor-pointer
                    hover:text-base-content
                "
                showButtonContent={<FontAwesomeIcon icon={faGear} />}
                ariaLabel={`Innstillinger for ${revue.name}`}
            >
                <div className="flex flex-col gap-8">
                    <RevueMetaForms
                        revue={revue}
                        closePopUpOnSuccess={popUpKey}
                        on="revue"
                        hrefAfterDestroy={revueRoutes.frontpage.href}
                    />
                    <SiteLink to={revueAdminRoutes.revues.revue(revue)}>Grupper i revyen</SiteLink>
                </div>
            </PopUp>
        </Form.Editable>
    )
}
