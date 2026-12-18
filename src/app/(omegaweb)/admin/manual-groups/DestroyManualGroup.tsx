import { DestroyManualGroupSubmitter } from './manualGroupSubmitters'

type PropTypes = {
    id: number,
    name: string,
}

export default function DestroyManualGroup({ id, name }: PropTypes) {
    return (
        <DestroyManualGroupSubmitter
            params={{ id }}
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
