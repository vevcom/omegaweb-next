'use client'
import { texts } from './texts'
import { classCapabilities } from '@/capabilities/groups/classes/capabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { CLASS_LEVEL_ORDERING, ClassLevelConfig } from '@/services/groups/constants'
import type { ClassLevel } from '@/prisma-generated-pn-types'

export const ChangeClassSubmitter = Submitter.fromCapability(
    { capability: classCapabilities.changeClassOfUser },
    ({ Field, Values }) => ({ currentLevel }: { currentLevel: ClassLevel | null }) => <>
        <Field
            kind="select"
            name="level"
            label={texts.class}
            options={CLASS_LEVEL_ORDERING.map(level => ({ value: level, label: ClassLevelConfig[level].name }))}
        />
        <Values of={['level']}>{([level]) => (
            <Form.SubmitButton confirmation={{
                confirm: true,
                text: `Sette brukeren i ${ClassLevelConfig[level ?? CLASS_LEVEL_ORDERING[0]].name}? `
                    + 'Klassen brukeren står i nå blir stående som historikk.',
            }}>
                {currentLevel ? 'Endre klasse' : 'Sett klasse'}
            </Form.SubmitButton>
        )}</Values>
    </>,
)
