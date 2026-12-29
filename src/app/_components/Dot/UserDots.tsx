import CreateDotForm from './CreateDotForm'
import DotExpieries from './DotExpieries'
import DotSettings from './DotSettings'
import { UpdateDotSubmitter } from './DotSubmitters'
import { Form } from '@/components/Form/Form'
import DateDisplay from '@/components/Date/Date'
import Table from '@/components/Table/Table'
import type { DotExpanded } from '@/services/dots/types'
import type { ReactNode } from 'react'

type PropTypes = {
    userId: number,
    dots: DotExpanded[],
    editMode?: boolean,
}

/**
 * Displays the dots of a single user with the expiry infered for each of their dot values.
 *
 * The forms are offered to those their authorizers let in, and with `editMode` only in edit mode.
 *
 * @param userId - The user the dots belong to. New dots are given to this user.
 * @param dots - The dots of the user, in ascending order of expiry.
 */
const dotsClassName = (valueLeft: number) => `py-[0.2em]! px-[0.6em]! rounded-[0.4em] whitespace-nowrap ${
    valueLeft > 0
        ? 'bg-error text-error-content'
        : 'bg-success text-success-content'
}`

export default function UserDots({
    userId,
    dots,
    editMode = false,
}: PropTypes) {
    const valueLeft = dots.reduce((total, dot) => total + dot.valueLeft, 0)

    return (
        <div>
            <div className="flex flex-row flex-wrap items-center gap-2">
                <span className={dotsClassName(valueLeft)}>
                    {valueLeft} {valueLeft === 1 ? 'aktiv prikk' : 'aktive prikker'}
                </span>
                <CreateDotForm userId={userId} editMode={editMode} />
            </div>
            {
                dots.length === 0 ?
                    <i>Ingen prikker å vise</i> :
                    <Table>
                        <thead>
                            <tr>
                                <th>Grunn</th>
                                <th>Gitt av</th>
                                <th>Gitt</th>
                                <th>Igjen</th>
                                <th>Utløpstider</th>
                                <DotSettingsGate editMode={editMode}><th></th></DotSettingsGate>
                            </tr>
                        </thead>
                        <tbody>
                            {
                                dots.map(dot => (
                                    <tr key={dot.id}>
                                        <td>{dot.reason}</td>
                                        <td>{dot.accuser.username}</td>
                                        <td><DateDisplay date={dot.createdAt} includeTime={false} /></td>
                                        <td className={dotsClassName(dot.valueLeft)}>
                                            {dot.valueLeft} / {dot.value}
                                        </td>
                                        <td><DotExpieries dot={dot} /></td>
                                        <DotSettingsGate editMode={editMode}>
                                            <td>
                                                <DotSettings dot={dot} />
                                            </td>
                                        </DotSettingsGate>
                                    </tr>
                                ))
                            }
                        </tbody>
                    </Table>
            }
        </div>
    )
}

/** What stands with the settings of a dot, shown as the update's form would be: in edit mode, or outright. */
function DotSettingsGate({ editMode, children }: { editMode: boolean, children: ReactNode }) {
    return editMode
        ? <Form.Editable submitter={UpdateDotSubmitter}>{children}</Form.Editable>
        : <Form.Allowed submitter={UpdateDotSubmitter}>{children}</Form.Allowed>
}
