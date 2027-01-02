'use client'
import { useReading, useSubmitter } from './submitterContext'
import SaveStatusIcon from '@/components/UI/SaveStatusIcon'

/** Where the form around it is in saving itself, as an icon in the top right corner of the form. */
export default function SaveStatus() {
    const submitter = useSubmitter('Form.SaveStatus')

    return <SaveStatusIcon status={useReading(submitter.subscribe, submitter.saveStatus)} />
}
