'use client'
import { CreateJobAdSubmitter } from './JobAdSubmitters'
import CompanyChooser from '@/components/Company/CompanyChooser'
import { Form } from '@/components/Form/Form'

export default function CreateJobAdForm() {
    return (
        <div
            className="
                mobile:grid mobile:grid-cols-[minmax(240px,320px)_1fr] mobile:gap-8 mobile:min-w-[80vw]
                mobile:max-h-[80vh] mobile:items-start
                max-mobile:flex max-mobile:flex-col max-mobile:gap-6
            "
        >
            <Form.Form
                submitter={CreateJobAdSubmitter}
                title="Lag en ny stillingsannonse"
                submitText="Opprett"
                closePopUpOnSuccess="jobAdForm"
                refreshOnSuccess
            />
            <CompanyChooser className="
                mobile:min-h-0 mobile:h-[80vh]
                max-mobile:max-h-[50vh]
            " />
        </div>
    )
}
