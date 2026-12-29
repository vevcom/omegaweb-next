'use client'
import { DestroyDotSubmitter, UpdateDotSubmitter } from './DotSubmitters'
import { texts } from './texts'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'
import { SettingsHeaderItemPopUp } from '@/components/HeaderItems/HeaderItemPopUp'
import type { DotExpanded } from '@/services/dots/types'

type PropTypes = {
    dot: DotExpanded,
}

/**
 * A pop up with the forms for changing and deleting a dot, each shown to those its authorizer lets in.
 * @param dot - The dot to administrate.
 */
export default function DotSettings({ dot }: PropTypes) {
    return (
        <SettingsHeaderItemPopUp popUpKey={`dotSettings ${dot.id}`}>
            <Form.Form
                submitter={Submitter.bind(UpdateDotSubmitter, { params: { id: dot.id } })}
                defaultValues={{ value: dot.value, reason: dot.reason }}
                title={texts.changeDot}
                submitText="Endre"
                refreshOnSuccess
            />
            <Form.Form
                submitter={Submitter.bind(DestroyDotSubmitter, { params: { id: dot.id } })}
                submitText={texts.delete}
                submitColor="error"
                confirmation={{
                    confirm: true,
                    text: 'Er du sikker på at du vil slette denne prikken?',
                }}
                refreshOnSuccess
            />
        </SettingsHeaderItemPopUp>
    )
}
