'use client'
import { CreateNewsSubmitter } from './NewsSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import { appHref } from '@/lib/sites/href'

export default function AddNews() {
    return (
        <div className="min-w-[20vw]">
            <Form.Form submitter={CreateNewsSubmitter} navigateWith={appHref('/news')} submitText="Lag nyhet" />
        </div>
    )
}
