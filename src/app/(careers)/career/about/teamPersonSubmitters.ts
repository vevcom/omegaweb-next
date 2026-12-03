'use client'
import { Form } from '@/components/Form/Declared/Form'
import { careersTeamPersonCapabilities } from '@/capabilities/careers/team/persons/capabilities'

export const {
    Submitter: CreateTeamPersonSubmitter,
    Field: CreateTeamPersonField,
    Editable: CreateTeamPersonEditable,
} = Form.Submitter({
    capability: careersTeamPersonCapabilities.create,
})

export const {
    Submitter: UpdateTeamPersonSubmitter,
    Field: UpdateTeamPersonField,
    Editable: UpdateTeamPersonEditable,
} = Form.Submitter({
    capability: careersTeamPersonCapabilities.update,
})

export const { Submitter: UpdateTeamPersonImageSubmitter, Field: UpdateTeamPersonImageField } = Form.Submitter({
    capability: careersTeamPersonCapabilities.updateImage,
})

export const { Submitter: MoveTeamPersonSubmitter, Field: MoveTeamPersonField } = Form.Submitter({
    capability: careersTeamPersonCapabilities.move,
})

export const { Submitter: DestroyTeamPersonSubmitter } = Form.Submitter({
    capability: careersTeamPersonCapabilities.destroy,
})
