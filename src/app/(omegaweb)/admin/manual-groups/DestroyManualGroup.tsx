import { DestroyManualGroupSubmitter } from './manualGroupSubmitters'

type PropTypes = {
    id: number,
    name: string,
    pensioned: boolean,
}

export default function DestroyManualGroup({ id, name, pensioned }: PropTypes) {
    return (
        <DestroyManualGroupSubmitter
            params={{ id }}
            authorizerData={{ pensioned }}
            refreshOnSuccess
            submitText="Slett"
            submitColor="error"
            confirmation={{
                confirm: true,
                text: `Er du sikker på at du vil slette gruppen ${name}? Alle medlemskap forsvinner med den.`
            }}
        />
    )
}
