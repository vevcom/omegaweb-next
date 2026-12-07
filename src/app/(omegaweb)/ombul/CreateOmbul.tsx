'use client'
import { CreateOmbulSubmitter } from './OmbulSubmitters'
import { Form } from '@/components/Form/Declared/BoundForm'
import { appHref } from '@/lib/sites/href'
import type { Ombul } from '@/prisma-generated-pn-types'

type PropTypes = {
    latestOmbul: Ombul | null
}

/**
 * This component is for creating ombul issues.
 * @param latestOmbul - The latest ombul issue, used to set default values for year and issueNumber of next ombul
 */
export default function CreateOmbul({ latestOmbul }: PropTypes) {
    const currentYear = new Date().getFullYear()

    let nextYear: number
    let nextIssue: number
    if (!latestOmbul) {
        nextYear = currentYear
        nextIssue = 1
    } else if (currentYear === latestOmbul?.year) {
        nextYear = currentYear
        nextIssue = latestOmbul.issueNumber + 1
    } else {
        nextYear = currentYear
        nextIssue = 1
    }

    return (
        <Form.Form
            submitter={CreateOmbulSubmitter}
            defaultValues={{ year: nextYear, issueNumber: nextIssue }}
            navigateWith={appHref('/ombul')}
            submitButton={false}
            className="
                min-w-[60vw] grid grid-cols-[1fr_1fr] grid-rows-[auto_auto] gap-10
                max-mobile:grid-cols-1
            "
        />
    )
}
