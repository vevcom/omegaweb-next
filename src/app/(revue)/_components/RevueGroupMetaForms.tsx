import { DestroyRevueGroupSubmitter, UpdateRevueGroupSubmitter } from './RevueGroupSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { RevueGroupShownIn } from './RevueGroupSubmitters'
import type { AppHref } from '@/lib/sites/href'
import type { RevueGroupType } from '@/prisma-generated-pn-types'

type PropTypes = {
    group: { id: number, name: string, type: RevueGroupType },
    /** Whether its sub group is pensioned. A committee's pension is its own. */
    pensioned: boolean,
    closePopUpOnSuccess?: string,
    /** Where the group is shown once it is renamed, as its name is its address. */
    shownIn: RevueGroupShownIn,
    hrefAfterDestroy: AppHref,
}

/** A revue group's name to change, and the group to delete. */
export default function RevueGroupMetaForms({
    group,
    pensioned,
    closePopUpOnSuccess,
    shownIn,
    hrefAfterDestroy,
}: PropTypes) {
    const params = { revueGroupId: group.id }

    return (
        <div className="flex flex-col gap-8 min-w-[min(24rem,80vw)]">
            <Form.Form
                submitter={Submitter.bind(UpdateRevueGroupSubmitter, { params, authorizerData: { pensioned } })}
                defaultValues={{ name: group.name }}
                title="Innstillinger"
                submitText="Lagre"
                refreshOnSuccess
                closePopUpOnSuccess={closePopUpOnSuccess}
                navigateWith={shownIn}
            />
            <Form.Form
                submitter={Submitter.bind(DestroyRevueGroupSubmitter, { params, authorizerData: { pensioned } })}
                submitText="Slett gruppen"
                submitColor="error"
                closePopUpOnSuccess={closePopUpOnSuccess}
                navigateWith={hrefAfterDestroy}
                confirmation={{
                    confirm: true,
                    text: group.type === 'REVUE_SUB_GROUP'
                        ? `Vil du slette ${group.name} med alle medlemskapene, også de i andre revyer?`
                        : `Vil du slette ${group.name} fra revysiden? Komiteen og medlemmene dens blir som de er.`,
                }}
            />
        </div>
    )
}
