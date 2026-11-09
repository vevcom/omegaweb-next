'use client'
import Form from '@/components/Form/Form'
import Textarea from '@/components/UI/Textarea'
import { replyToInboxMailAction } from '@/services/mail/inbox/actions'
import { configureAction } from '@/services/configureAction'
import useSiteRouter from '@/hooks/useSiteRouter'
import { useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faReply, faXmark } from '@fortawesome/free-solid-svg-icons'

type PropTypes = {
    address: string
    mailId: number
    /** Where the reply goes, shown so the user knows who they're answering. */
    to: string
}

export default function ReplyForm({ address, mailId, to }: PropTypes) {
    const [open, setOpen] = useState(false)
    const router = useSiteRouter()

    if (!open) {
        return <div>
            <button type="button" className="secondary-btn inline-flex items-center gap-2 m-0" onClick={() => setOpen(true)}>
                <FontAwesomeIcon icon={faReply} /> Svar
            </button>
        </div>
    }

    return <div className="flex flex-col gap-2 p-4 rounded-inner bg-base-200 text-base-content">
        <div className="flex flex-wrap items-center justify-between gap-2 wrap-anywhere">
            <span>Svar fra <strong>{address}</strong> til <strong>{to}</strong></span>
            <button
                type="button"
                aria-label="Avbryt svar"
                className="border-none bg-transparent text-base-content text-l cursor-pointer"
                onClick={() => setOpen(false)}
            >
                <FontAwesomeIcon icon={faXmark} />
            </button>
        </div>
        <Form
            action={configureAction(replyToInboxMailAction, { params: { address, mailId } })}
            submitText="Send svar"
            successCallback={() => {
                setOpen(false)
                router.refresh()
            }}
        >
            <Textarea name="text" label="Melding" rows={8} autoFocus />
        </Form>
    </div>
}
