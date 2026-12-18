'use client'
import {
    CreateRevueSubGroupEditable,
    CreateRevueSubGroupField,
    CreateRevueSubGroupSubmitter,
} from '@/app/(revue)/_components/revueGroupSubmitters'
import PopUp from '@/components/PopUp/PopUp'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'

type PropTypes = {
    revue: { id: number, year: number },
}

export default function CreateRevueGroup({ revue }: PropTypes) {
    const popUpKey = `CreateRevueGroup${revue.id}`

    return <CreateRevueSubGroupEditable>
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
            <CreateRevueSubGroupSubmitter
                params={{ revueId: revue.id }}
                title="Ny undergruppe"
                submitText="Legg til"
                closePopUpOnSuccess={popUpKey}
                navigateWith={{ year: revue.year }}
            >
                <CreateRevueSubGroupField kind="string" name="name" label="Navn" />
            </CreateRevueSubGroupSubmitter>
        </PopUp>
    </CreateRevueSubGroupEditable>
}
