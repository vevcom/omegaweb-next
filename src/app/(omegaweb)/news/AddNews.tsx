'use client'
import { CreateNewsSubmitter } from './NewsSubmitters'
import { Form } from '@/components/Form/Form'

export default function AddNews() {
    return <Form.Form submitter={CreateNewsSubmitter} submitText="Lag nyhet" refreshOnSuccess />
}
