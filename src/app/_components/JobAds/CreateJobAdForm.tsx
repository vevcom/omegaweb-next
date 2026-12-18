'use client'
import CompanyChooser from './CompanyChooser'
import { CreateJobAdField, CreateJobAdSubmitter } from './jobAdSubmitters'
import { jobAdOptions } from '@/services/careers/jobAds/constants'

export default function CreateJobAdForm() {
    return (
        <div
            className="
                mobile:grid mobile:grid-cols-[minmax(240px,320px)_1fr] mobile:gap-8 mobile:min-w-[80vw]
                mobile:max-h-[80vh] mobile:items-start
                max-mobile:flex max-mobile:flex-col max-mobile:gap-6
            "
        >
            <CreateJobAdSubmitter
                title="Lag en ny stillingsannonse"
                submitText="Opprett"
                refreshOnSuccess
            >
                <CreateJobAdField kind="string" name="articleName" label="Tittel" />
                <CreateJobAdField kind="string" name="description" label="Beskrivelse" />
                <CreateJobAdField kind="string" name="location" label="Sted" />
                <CreateJobAdField kind="selectedCompany" name="companyId" label="Bedrift" />
                <CreateJobAdField kind="select" name="type" label="Type" options={jobAdOptions} />
                <CreateJobAdField kind="date" name="applicationDeadline" label="Søknadsfrist" includeTime />
                <CreateJobAdField kind="boolean" name="rollingDueDate" label="Løpende" slider />
            </CreateJobAdSubmitter>
            <CompanyChooser className="
                mobile:min-h-0 mobile:h-[80vh]
                max-mobile:max-h-[50vh]
            " />
        </div>
    )
}
