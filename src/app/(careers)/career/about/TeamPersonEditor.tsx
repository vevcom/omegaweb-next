'use client'
import { controlClassName } from './teamControlClassName'
import {
    DestroyTeamPersonSubmitter,
    MoveTeamPersonSubmitter,
    UpdateTeamPersonImageSubmitter,
    UpdateTeamPersonSubmitter,
} from './TeamPersonSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import PopUp from '@/components/PopUp/PopUp'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowLeft, faArrowRight, faPencil } from '@fortawesome/free-solid-svg-icons'
import type { ExpandedCareerTeamPerson } from '@/services/careers/team/persons/types'
import type { IconDefinition } from '@fortawesome/free-solid-svg-icons'

type PropTypes = {
    person: ExpandedCareerTeamPerson
    canMoveBack: boolean
    canMoveForward: boolean
}

export default function TeamPersonEditor({ person, canMoveBack, canMoveForward }: PropTypes) {
    const popUpKey = `EditCareersTeamPerson${person.id}`
    const params = { personId: person.id }

    return <Form.Editable submitter={UpdateTeamPersonSubmitter}>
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
                    <Form.Form
                        submitter={Submitter.bind(UpdateTeamPersonSubmitter, { params })}
                        title="Rediger person"
                        submitText="Lagre"
                        refreshOnSuccess
                        closePopUpOnSuccess={popUpKey}
                        defaultValues={{ name: person.name, title: person.title, email: person.email ?? '' }}
                    />
                    <Form.Form
                        submitter={Submitter.bind(UpdateTeamPersonImageSubmitter, { params })}
                        title="Bilde"
                        submitText="Last opp bilde"
                        refreshOnSuccess
                        closePopUpOnSuccess={popUpKey}
                    />
                    <Form.Form
                        submitter={Submitter.bind(DestroyTeamPersonSubmitter, { params })}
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
    </Form.Editable>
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
        <Form.Form
            submitter={Submitter.bind(MoveTeamPersonSubmitter, { params: { personId } })}
            props={{ label, icon }}
            defaultValues={{ direction }}
            disabled={disabled}
            submitButton={false}
            refreshOnSuccess
            className="flex flex-col w-auto!"
        />
    )
}
