'use client'
import { texts } from './texts'
import PickedText from '@/components/UI/PickedText'
import { userCapabilities } from '@/capabilities/users/capabilities'
import { Form } from '@/components/Form/Form'
import { Submitter } from '@/components/Submitter/Submitter'

export const CreateUserSubmitter = Submitter.fromCapability({ capability: userCapabilities.create }, ({ Field }) => <>
    <Field kind="string" label={texts.email} name="email"/>
    <Field kind="string" label={texts.username} name="username"/>
    <Field kind="string" label={texts.firstname} name="firstname"/>
    <Field kind="string" label={texts.lastname} name="lastname"/>
    <Form.Text>
        <p><PickedText>{texts.newUserGetsEmail}</PickedText></p>
    </Form.Text>
</>)
