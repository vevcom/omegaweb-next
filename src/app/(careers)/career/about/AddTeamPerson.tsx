'use client'
import { CreateTeamPersonField, CreateTeamPersonSubmitter } from './teamPersonSubmitters'
import PopUp from '@/components/PopUp/PopUp'
import useEditMode from '@/hooks/useEditMode'
import { careersTeamPersonCapabilities } from '@/capabilities/careers/team/persons/capabilities'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'

export default function AddTeamPerson({ departmentId }: { departmentId: number }) {
    const editable = useEditMode({ capability: careersTeamPersonCapabilities.create })
    const popUpKey = `AddCareersTeamPerson${departmentId}`

    if (!editable) return null
    return (
        <PopUp
            popUpKey={popUpKey}
            showButtonClass="
                flex flex-col items-center justify-center gap-2 aspect-4/5 w-full border border-dashed border-base-300
                bg-transparent text-base-content/80 cursor-pointer transition-colors
                hover:bg-base-300
            "
            showButtonContent={<>
                <FontAwesomeIcon icon={faPlus} />
                Legg til person
            </>}
        >
            <CreateTeamPersonSubmitter
                params={{ departmentId }}
                title="Ny person"
                submitText="Legg til"
                refreshOnSuccess
                closePopUpOnSuccess={popUpKey}
            >
                <CreateTeamPersonField kind="string" name="name" label="Navn" />
                <CreateTeamPersonField kind="string" name="title" label="Tittel" />
                <CreateTeamPersonField kind="string" name="email" label="E-post (valgfri)" />
            </CreateTeamPersonSubmitter>
        </PopUp>
    )
}
