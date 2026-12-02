import { CreateInterestGroupField, CreateInterestGroupSubmitter } from './interestGroupSubmitters'

export default function CreateInterestGroupForm() {
    return (
        <div className="
            min-w-[50vw] min-h-[50vh] grid place-items-center
            [&_form]:grid [&_form]:place-items-center
            [&_form>*]:w-[200px] [&_form>*]:m-0
            [&_form_button[type=submit]]:w-[220px]
            [&_form>*:has(>button[type=submit])]:w-[220px]
        ">
            <h2>Lag interessegruppe</h2>
            <CreateInterestGroupSubmitter refreshOnSuccess submitText="Lag interessegruppe">
                <CreateInterestGroupField kind="string" name="name" label="Navn" />
            </CreateInterestGroupSubmitter>
        </div>
    )
}
