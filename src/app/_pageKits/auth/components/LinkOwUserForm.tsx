'use client'
import { LinkOwUserSubmitter } from './LinkOwUserSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { SiteName } from '@/lib/sites/site'

type PropTypes = {
    site: SiteName,
    userId: number,
    title?: string,
}

export default function LinkOwUserForm({ site, userId, title = 'Koble til gammel bruker' }: PropTypes) {
    return <Form.Form
        submitter={Submitter.bind(LinkOwUserSubmitter, { params: { userId, site }, authorizerData: { userId } })}
        title={title}
        submitButton={false}
    />
}
