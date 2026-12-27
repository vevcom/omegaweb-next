'use client'
import { CreateRevueSubGroupSubmitter } from '@/app/(revue)/_components/RevueGroupSubmitters'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PopUp from '@/components/PopUp/PopUp'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'

type PropTypes = {
    revue: { id: number, year: number },
}

export default function CreateRevueGroup({ revue }: PropTypes) {
    const popUpKey = `CreateRevueGroup${revue.id}`

    return <Form.Editable submitter={CreateRevueSubGroupSubmitter}>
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
            <Form.Form
                submitter={Submitter.bind(CreateRevueSubGroupSubmitter, { params: { revueId: revue.id } })}
                title="Ny undergruppe"
                submitText="Legg til"
                refreshOnSuccess
                closePopUpOnSuccess={popUpKey}
                navigateWith={{ year: revue.year }}
            />
        </PopUp>
    </Form.Editable>
}
