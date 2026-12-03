'use client'
import ReleasePeriodForm from './ReleasePeriodForm'
import PricePeriodForm from './PricePeriodForm'
import {
    CreatePricePeriodAllowed,
    CreateReleasePeriodAllowed,
    DestroyPricePeriodSubmitter,
    DestroyReleasePeriodSubmitter,
    UpdatePricePeriodAllowed,
    UpdateReleasePeriodAllowed,
} from './cabinPeriodSubmitters'
import { buttonClassName } from '@/components/UI/buttonClassName'
import PopUp from '@/app/_components/PopUp/PopUp'
import { displayDate } from '@/lib/dates/displayDate'
import SimpleTable from '@/app/_components/Table/SimpleTable'
import type { PricePeriod, ReleasePeriod } from '@/prisma-generated-pn-types'


export default function PageStateWrapper({
    releasePeriods,
    pricePeriods,
    currentReleasePeriod,
}: {
    releasePeriods: ReleasePeriod[] | null,
    pricePeriods: PricePeriod[] | null,
    currentReleasePeriod: ReleasePeriod | null,
}) {
    function isPricePeriodReleased(pricePeriod: PricePeriod): boolean {
        return currentReleasePeriod !== null && pricePeriod.validFrom <= currentReleasePeriod.releaseUntil
    }

    return <>

        <CreateReleasePeriodAllowed>
            <PopUp
                popUpKey="CreateNewReleasePeriod"
                showButtonContent="Nytt slipp"
                showButtonClass={buttonClassName()}
            >
                <ReleasePeriodForm closePopUpOnSuccess="CreateNewReleasePeriod" />
            </PopUp>
        </CreateReleasePeriodAllowed>

        {releasePeriods && <SimpleTable
            header={[
                'Slipptidspunkt',
                'Slipper fram til',
                'Endre',
                'Slett',
            ]}
            body={releasePeriods.map(period => [
                displayDate(period.releaseTime, false),
                displayDate(period.releaseUntil, false),
                period.releaseTime < new Date() ? '' :
                    <UpdateReleasePeriodAllowed key={period.id}>
                        <PopUp popUpKey={`UpdateReleasePeriod${period.id}`} showButtonContent="Endre">
                            <ReleasePeriodForm
                                period={period}
                                closePopUpOnSuccess={`UpdateReleasePeriod${period.id}`}
                            />
                        </PopUp>
                    </UpdateReleasePeriodAllowed>,
                period.releaseTime < new Date() ? 'Slippet er publisert.' :
                    <DestroyReleasePeriodSubmitter
                        key={period.id}
                        params={{ id: period.id }}
                        submitText="Slett"
                        submitColor="error"
                        refreshOnSuccess
                        confirmation={{
                            confirm: true,
                            text: 'Er du sikker på at du vil slette dette slippet?'
                        }}
                    />
            ])}
        />}

        <CreatePricePeriodAllowed>
            <PopUp
                popUpKey="CreateNewPricePeriod"
                showButtonContent="Ny prisperiode"
                showButtonClass={buttonClassName()}
            >
                <PricePeriodForm closePopUpOnSuccess="CreateNewPricePeriod" />
            </PopUp>
        </CreatePricePeriodAllowed>

        {pricePeriods && <SimpleTable
            header={[
                'Startdato',
                'Endre',
                'Slett'
            ]}
            body={pricePeriods.map(period => [
                displayDate(period.validFrom, false),
                isPricePeriodReleased(period) ? '' :
                    <UpdatePricePeriodAllowed key={period.id}>
                        <PopUp popUpKey={`UpdatePricePeriod${period.id}`} showButtonContent="Endre">
                            <PricePeriodForm period={period} closePopUpOnSuccess={`UpdatePricePeriod${period.id}`} />
                        </PopUp>
                    </UpdatePricePeriodAllowed>,
                isPricePeriodReleased(period) ? 'Prisperioden er publisert.' :
                    <DestroyPricePeriodSubmitter
                        key={period.id}
                        params={{ id: period.id }}
                        submitText="Slett"
                        submitColor="error"
                        refreshOnSuccess
                        confirmation={{
                            confirm: true,
                            text: 'Er du sikker på at du vil slette denne prisperioden? '
                                + 'Dette sletter alle priser knyttet til perioden.'
                        }}
                    />
            ])}
        />}

    </>
}
