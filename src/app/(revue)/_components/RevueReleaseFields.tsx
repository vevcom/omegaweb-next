import { Form } from '@/components/Form/Form'
import type { ReactNode } from 'react'

// Written out, since the members of the form that creates a revue and of the one that changes it are no one type.
type ReleaseField = {
    (props: { kind: 'clearableDate', includeTime: true, name: 'releaseTime', label: string }): ReactNode,
    (props: { kind: 'boolean', slider: true, name: 'themeSecret', label: string }): ReactNode,
}

/** When a revue is released, and whether its colours are secret until then, in a form. */
export function RevueReleaseFields({ Field }: { Field: ReleaseField }) {
    return <Form.Section legend="Slipp">
        <Form.Text>
            Navnet og artikkelen er hemmelige til revyen er sluppet. Uten et slipptidspunkt er den ikke sluppet.
        </Form.Text>
        <Field kind="clearableDate" includeTime name="releaseTime" label="Slipptidspunkt" />
        <Field kind="boolean" slider name="themeSecret" label="Hold fargene hemmelige til slippet" />
    </Form.Section>
}
