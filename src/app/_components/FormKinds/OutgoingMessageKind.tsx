'use client'
import { Form } from '@/components/Form/Form'
import Checkbox from '@/components/UI/Checkbox'
import Textarea from '@/components/UI/Textarea'
import { hasShapeOf } from '@/lib/fields/hasShapeOf'
import { useState } from 'react'
import { z } from 'zod'
import type { ComponentProps } from 'react'

const writtenSchema = z.object({ text: z.string() })
const hintClassName = 'm-0 text-s text-base-content/80'

type OutgoingMessageSpec = {
    writes: { text: string } | null,
    props: {
        /** What is sent when nothing else is written, and `facts`, which is sent below what is. */
        mail: { subject: string, text: string, facts: string },
        /** What the one it is for is told when it is not sent, said once that is chosen. */
        unsent: string,
    },
}

type OutgoingMessageProps = ComponentProps<Parameters<typeof Form.defineKind.controlled<OutgoingMessageSpec>>[1]>

/**
 * The mail a submit sends, shown before it is sent. It writes the text once it is changed, null for no
 * mail, and nothing while it is the mail's own, which then follows what the mail is made from. What was
 * written is kept while no mail is chosen, and an emptied text gives way to the mail's own.
 */
export const outgoingMessageKind = Form.defineKind.controlled<OutgoingMessageSpec>(undefined, OutgoingMessageInput)

function OutgoingMessageInput({ label, field, mail, unsent }: OutgoingMessageProps) {
    const written = hasShapeOf(writtenSchema, field.value) ? field.value : undefined
    const [kept, setKept] = useState(written)
    return <div className="flex flex-col gap-1">
        {field.value !== null && <>
            <Textarea
                name={field.name}
                label={label}
                value={written?.text ?? mail.text}
                onChange={({ target: { value } }) => field.set(value === mail.text ? undefined : { text: value })}
                onBlur={field.leave}
            />
            <p className={hintClassName}>Emne: {mail.subject}</p>
            {written && <p className={hintClassName}>
                Under teksten din står det: «{mail.facts}» Rett teksten om den sier noe annet.
            </p>}
        </>}
        <Checkbox
            label="Ikke send e-post"
            checked={field.value === null}
            onChange={event => {
                if (event.target.checked) setKept(written?.text.trim() ? written : undefined)
                field.set(event.target.checked ? null : kept)
                field.leave()
            }}
        />
        {field.value === null && <p className={hintClassName}>{unsent}</p>}
    </div>
}
