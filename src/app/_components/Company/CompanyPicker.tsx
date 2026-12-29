'use client'
import CompanyChooser from './CompanyChooser'
import SelectedCompany from './SelectedCompany'
import PickInPopUp from '@/components/PopUp/PickInPopUp'
import { CompanySelectionContext } from '@/contexts/CompanySelection'
import { CompanyPaging } from '@/contexts/paging/CompanyPaging'
import { Paging } from '@/components/Paging/Paging'
import useAllowed from '@/hooks/capabilities/useAllowed'
import { companyClientCapabilities } from '@/capabilities/careers/companies/clientCapabilities'
import { ClientCapabilities } from '@/lib/capabilities/ClientCapabilities'
import { useState } from 'react'
import type { SelectableCompany } from '@/contexts/CompanySelection'
import type { CompanyExpanded } from '@/services/careers/companies/types'

export type CompanyPickerProps = {
    /** The company picked as the page read it, whose name is known before the list has shown it. */
    known: SelectableCompany | null,
}

// Kept out of the component, since the paging starts the list over when it is given new ones.
const noCompanies: CompanyExpanded[] = []
const firstPage = { page: 0, pageSize: 10 } as const
const allCompanies = { name: undefined }

/**
 * A company that may be left out, with a button that takes it away and, for those who may read the
 * companies, one that opens them in a pop-up to pick from, which a pick closes. It holds no pick:
 * `picked` is the company's id, or null for none, and `onPick` says what was picked. It learns the name
 * of a company picked in the list. The pop-up is shown where the nearest `PopUpProvider` shows its
 * pop-ups, which whoever mounts a form with the picker in it places outside that form.
 */
export default function CompanyPicker({ label, picked, known, onPick }: CompanyPickerProps & {
    label: string,
    picked: number | null,
    onPick: (companyId: number | null) => void,
}) {
    const [learned, setLearned] = useState<SelectableCompany | null>(null)
    const allowed = useAllowed({ readCompanies: ClientCapabilities.under(companyClientCapabilities, 'readPage') })
    const company = picked === null ? null : (
        [learned, known].find(named => named?.id === picked) ?? { id: picked, name: `Bedrift ${picked}` }
    )
    const pick = (chosen: SelectableCompany) => {
        setLearned(chosen)
        onPick(chosen.id)
    }

    return (
        <SelectedCompany label={label} company={company} none="Ingen bedrift">
            {(allowed.readCompanies.authorized || company) && <PickInPopUp
                mayPick={allowed.readCompanies.authorized}
                buttonText={company ? 'Bytt' : 'Velg bedrift'}
                onRemove={company && (() => onPick(null))}
            >
                {close => <Paging.Provider
                    paging={CompanyPaging}
                    serverRenderedData={noCompanies}
                    startPage={firstPage}
                    details={allCompanies}
                >
                    <CompanySelectionContext.Provider value={{
                        selectedCompany: company,
                        // A card takes a click on the company already picked as taking it away, which here only closes.
                        setSelectedCompany: chosen => {
                            if (chosen) pick(chosen)
                            close()
                        },
                    }}>
                        <CompanyChooser className="w-[min(80vw,60rem)] h-[70svh]" />
                    </CompanySelectionContext.Provider>
                </Paging.Provider>}
            </PickInPopUp>}
        </SelectedCompany>
    )
}
