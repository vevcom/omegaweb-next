'use client'
import {
    DestroyTeamPersonSubmitter,
    MoveTeamPersonField,
    MoveTeamPersonSubmitter,
    UpdateTeamPersonField,
    UpdateTeamPersonImageField,
    UpdateTeamPersonImageSubmitter,
    UpdateTeamPersonSubmitter,
} from './teamPersonSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { buttonClassName } from '@/components/UI/buttonClassName'
import PopUp from '@/components/PopUp/PopUp'
import useEditMode from '@/hooks/useEditMode'
import { careersTeamPersonCapabilities } from '@/capabilities/careers/team/persons/capabilities'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowLeft, faArrowRight, faPencil } from '@fortawesome/free-solid-svg-icons'
import type { ExpandedCareerTeamPerson } from '@/services/careers/team/persons/types'
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'

type PropTypes = {
    person: ExpandedCareerTeamPerson
    canMoveBack: boolean
    canMoveForward: boolean
}

const controlClassName = buttonClassName({ variant: 'icon', color: 'neutral', className: 'bg-base-300! rounded-full!' })

export default function TeamPersonEditor({ person, canMoveBack, canMoveForward }: PropTypes) {
    const editable = useEditMode({ capability: careersTeamPersonCapabilities.update })
    const popUpKey = `EditCareersTeamPerson${person.id}`
    const params = { personId: person.id }

    if (!editable) return null
    return (
        <div className="flex items-center gap-2 mt-3">
            <MoveButton
                personId={person.id}
                direction="UP"
                disabled={!canMoveBack}
                label="Flytt bakover"
                icon={faArrowLeft}
            />
            <MoveButton
                personId={person.id}
                direction="DOWN"
                disabled={!canMoveForward}
                label="Flytt fremover"
                icon={faArrowRight}
            />
            <PopUp
                popUpKey={popUpKey}
                showButtonClass={controlClassName}
                showButtonContent={<FontAwesomeIcon icon={faPencil} />}
                ariaLabel={`Rediger ${person.name}`}
            >
                <div className="flex flex-col gap-8 min-w-[min(24rem,80vw)]">
                    <UpdateTeamPersonSubmitter
                        params={params}
                        title="Rediger person"
                        submitText="Lagre"
                        refreshOnSuccess
                        closePopUpOnSuccess={popUpKey}
                        defaultValues={{ name: person.name, title: person.title, email: person.email ?? '' }}
                    >
                        <UpdateTeamPersonField kind="string" name="name" label="Navn" />
                        <UpdateTeamPersonField kind="string" name="title" label="Tittel" />
                        <UpdateTeamPersonField kind="string" name="email" label="E-post" />
                    </UpdateTeamPersonSubmitter>
                    <UpdateTeamPersonImageSubmitter
                        params={params}
                        title="Bilde"
                        submitText="Last opp bilde"
                        refreshOnSuccess
                        closePopUpOnSuccess={popUpKey}
                    >
                        <UpdateTeamPersonImageField kind="file" name="imageFile" label="Portrett" />
                    </UpdateTeamPersonImageSubmitter>
                    <DestroyTeamPersonSubmitter
                        params={params}
                        submitText="Fjern person"
                        submitColor="error"
                        refreshOnSuccess
                        closePopUpOnSuccess={popUpKey}
                        confirmation={{
                            confirm: true,
                            text: `Vil du fjerne ${person.name}?`,
                        }}
                    />
                </div>
            </PopUp>
        </div>
    )
}

/**
 * A move is a form whose one value, the direction, is given and not shown. Its error is shown under
 * the row, over what is below it, so the row keeps its height.
 */
function MoveButton({ personId, direction, disabled, label, icon }: {
    personId: number,
    direction: 'UP' | 'DOWN',
    disabled: boolean,
    label: string,
    icon: IconDefinition,
}) {
    return (
        <MoveTeamPersonSubmitter
            params={{ personId }}
            defaultValues={{ direction }}
            disabled={disabled}
            submitButton={false}
            refreshOnSuccess
            className="flex w-auto!"
        >
            <MoveTeamPersonField kind="hidden" name="direction" label="Retning" />
            <Form.UnstyledSubmitButton className={controlClassName} aria-label={label}>
                <FontAwesomeIcon icon={icon} />
            </Form.UnstyledSubmitButton>
            <Form.SubmitError className="absolute top-full left-0 mt-1 w-max text-s" />
        </MoveTeamPersonSubmitter>
    )
}
