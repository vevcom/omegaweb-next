import { BumpClassesSubmitter } from './bumpClassesSubmitters'

export default function BumpClasses() {
    return (
        <BumpClassesSubmitter
            refreshOnSuccess
            submitText="Rykk opp klassene"
            confirmation={{
                confirm: true,
                text: 'Dette rykker alle studenter opp én klasse. Er du sikker på at du vil fortsette?'
            }}
        />
    )
}
