'use client'
import { ConfirmLinkOwUserSubmitter } from './ConfirmLinkOwUserSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import type { ConfirmLinkOwUserProps } from './ConfirmLinkOwUserSubmitters'

type PropTypes = ConfirmLinkOwUserProps & { token: string }

export default function ConfirmLinkOwUserForm({ token, loginPath, linkRequest }: PropTypes) {
    return <Form.Form
        submitter={Form.bind(ConfirmLinkOwUserSubmitter, { params: { token } })}
        submitButton={false}
        props={{ loginPath, linkRequest }}
    />
}
