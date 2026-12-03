'use client'
import { revueLinks } from '@/app/(revue)/links'
import { CreateRevueGroupEditable } from '@/app/(revue)/_components/revueGroupSubmitters'
import Form from '@/components/Form/Form'
import PopUp from '@/components/PopUp/PopUp'
import TextInput from '@/components/UI/TextInput'
import { configureAction } from '@/services/configureAction'
import { createRevueGroupAction } from '@/capabilities/revue/groups/actions'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'

type PropTypes = {
    revue: { id: number, year: number },
}

export default function CreateRevueGroup({ revue }: PropTypes) {
    const popUpKey = `CreateRevueGroup${revue.id}`
    const createGroup = configureAction(createRevueGroupAction, { params: { revueId: revue.id } })

    return <CreateRevueGroupEditable>
        <PopUp
            popUpKey={popUpKey}
            showButtonClass="
                flex items-center justify-center gap-2 w-full h-full p-4 border border-dashed border-base-300
                bg-transparent text-base-content/80 cursor-pointer transition-colors
                hover:bg-base-300
            "
            showButtonContent={<>
                <FontAwesomeIcon icon={faPlus} />
                Legg til undergruppe
            </>}
        >
            <Form
                title="Ny undergruppe"
                action={createGroup}
                submitText="Legg til"
                closePopUpOnSuccess={popUpKey}
                navigateOnSuccess={group => revueLinks.revueGroup(revue, group)}
            >
                <input type="hidden" name="type" value="REVUE_SUB_GROUP" />
                <TextInput name="name" label="Navn" />
            </Form>
        </PopUp>
    </CreateRevueGroupEditable>
}
