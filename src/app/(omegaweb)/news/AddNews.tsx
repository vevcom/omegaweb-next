'use client'
import { CreateNewsSubmitter } from './NewsSubmitters'
import { Form } from '@/components/Form/Form'

export default function AddNews() {
    return (
        <div className="min-w-[20vw]">
            <Form.Form submitter={CreateNewsSubmitter} submitText="Lag nyhet" />
        </div>
    )
}
