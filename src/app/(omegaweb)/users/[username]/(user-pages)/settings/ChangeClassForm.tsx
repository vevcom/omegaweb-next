'use client'
import { ChangeClassField, ChangeClassSubmitter, ChangeClassValues } from './changeClassSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { CLASS_LEVEL_ORDERING, ClassLevelConfig } from '@/services/groups/constants'
import type { ClassLevel } from '@/prisma-generated-pn-types'

type PropTypes = {
    userId: number,
    /**
     * The class the user is in now, or null when they have not been placed in one. It is only the
     * starting point of the select - the service decides what changing it means.
     */
    currentLevel: ClassLevel | null,
}

/**
 * Moves a user into a class. The class is set for the order the class groups are in - the current
 * one - and the memberships the user held before are kept, inactive, as the record of which class
 * they were in then.
 */
export default function ChangeClassForm({ userId, currentLevel }: PropTypes) {
    return (
        <ChangeClassSubmitter
            params={{ userId }}
            defaultValues={{ level: currentLevel ?? CLASS_LEVEL_ORDERING[0] }}
            title="Klasse"
            submitButton={false}
            refreshOnSuccess
        >
            <ChangeClassField
                kind="select"
                name="level"
                label="Klasse"
                options={CLASS_LEVEL_ORDERING.map(level => ({ value: level, label: ClassLevelConfig[level].name }))}
            />
            <ChangeClassValues of={['level']}>{([level]) => (
                <Form.SubmitButton confirmation={{
                    confirm: true,
                    text: `Sette brukeren i ${ClassLevelConfig[level ?? CLASS_LEVEL_ORDERING[0]].name}? `
                        + 'Klassen brukeren står i nå blir stående som historikk.',
                }}>
                    {currentLevel ? 'Endre klasse' : 'Sett klasse'}
                </Form.SubmitButton>
            )}</ChangeClassValues>
        </ChangeClassSubmitter>
    )
}
