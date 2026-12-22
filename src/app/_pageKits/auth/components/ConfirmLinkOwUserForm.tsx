'use client'
import { ConfirmLinkOwUserSubmitter } from './ConfirmLinkOwUserSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { ConfirmLinkOwUserProps } from './ConfirmLinkOwUserSubmitters'

type PropTypes = ConfirmLinkOwUserProps & { token: string }

export default function ConfirmLinkOwUserForm({ token, loginPath, linkRequest }: PropTypes) {
    return <Form.Form
        submitter={Submitter.bind(ConfirmLinkOwUserSubmitter, { params: { token } })}
        submitButton={false}
        props={{ loginPath, linkRequest }}
    />
}
