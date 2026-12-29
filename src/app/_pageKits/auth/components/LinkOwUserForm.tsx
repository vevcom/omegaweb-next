'use client'
import { LinkOwUserSubmitter } from './LinkOwUserSubmitters'
import { texts } from '@/pageKits/auth/texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import type { LanguageText } from '@/lib/languages'
import type { SiteName } from '@/lib/sites/site'

type PropTypes = {
    site: SiteName,
    userId: number,
    title?: LanguageText,
}

export default function LinkOwUserForm({ site, userId, title = texts.linkOldUser }: PropTypes) {
    return <Form.Form
        submitter={Submitter.bind(LinkOwUserSubmitter, { params: { userId, site }, authorizerData: { userId } })}
        title={title}
        submitButton={false}
    />
}
