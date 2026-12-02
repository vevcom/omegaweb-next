'use client'
import OmbulCover from './OmbulCover'
import { CreateOmbulField, CreateOmbulSubmitter, CreateOmbulValues } from './ombulSubmitters'
import { Form } from '@/components/Form/Declared/Form'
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
        <CreateOmbulSubmitter
            defaultValues={{ year: nextYear, issueNumber: nextIssue }}
            navigateWith={appHref('/ombul')}
            submitButton={false}
            className="
                min-w-[60vw] grid grid-cols-[1fr_1fr] grid-rows-[auto_auto] gap-10
                max-mobile:grid-cols-1
            "
        >
            <h1 className="col-[1/3] row-[1/2]">Lag ny ombul</h1>
            <div className="
                col-[1/2] min-w-[30vw]
                [&_textarea]:min-h-[100px]
            ">
                <CreateOmbulField kind="string" name="name" label="Navn" />
                <CreateOmbulField kind="text" name="description" label="Beskrivelse" />
                <CreateOmbulField kind="number" name="year" label="År" />
                <CreateOmbulField kind="number" name="issueNumber" label="Nummer" />
                <CreateOmbulField kind="file" name="ombulFile" label="Ombul-fil" />
                <CreateOmbulField kind="file" name="ombulCoverImage" label="Forsidebilde" />
                <Form.SubmitButton>Lag ombul</Form.SubmitButton>
            </div>
            <div className="
                col-[2/3] ml-4 w-[70%] h-[70%] min-w-[20vw] max-w-[30vw]
                max-mobile:hidden
                [&_img]:w-[70%]! [&_img]:h-full [&_img]:object-contain! [&_img]:mb-2
            ">
                <CreateOmbulValues of={['ombulCoverImage', 'name', 'year', 'issueNumber', 'description']}>
                    {([coverImage, name, year, issueNumber, description]) => (
                        <OmbulCover ombul={null} preview={{
                            pImage: coverImage ?? new File([], 'cover'),
                            pName: name ?? '',
                            pYear: year?.toString() ?? '',
                            pIssueNumber: issueNumber?.toString() ?? '',
                            pDescription: description ?? '',
                        }} />
                    )}
                </CreateOmbulValues>
            </div>
        </CreateOmbulSubmitter>
    )
}
