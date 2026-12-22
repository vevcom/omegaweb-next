'use client'
import ReleasePeriodForm from './ReleasePeriodForm'
import PricePeriodForm from './PricePeriodForm'
import {
    CreatePricePeriodSubmitter,
    CreateReleasePeriodSubmitter,
    DestroyPricePeriodSubmitter,
    DestroyReleasePeriodSubmitter,
    UpdatePricePeriodSubmitter,
    UpdateReleasePeriodSubmitter,
} from './CabinPeriodSubmitters'
import { Form } from '@/components/Form/Declared/Form'
import { Submitter } from '@/components/Submitter/Submitter'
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

        <Form.Allowed submitter={CreateReleasePeriodSubmitter}>
            <PopUp
                popUpKey="CreateNewReleasePeriod"
                showButtonContent="Nytt slipp"
                showButtonClass={buttonClassName()}
            >
                <ReleasePeriodForm closePopUpOnSuccess="CreateNewReleasePeriod" />
            </PopUp>
        </Form.Allowed>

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
                    <Form.Allowed key={period.id} submitter={UpdateReleasePeriodSubmitter}>
                        <PopUp popUpKey={`UpdateReleasePeriod${period.id}`} showButtonContent="Endre">
                            <ReleasePeriodForm
                                period={period}
                                closePopUpOnSuccess={`UpdateReleasePeriod${period.id}`}
                            />
                        </PopUp>
                    </Form.Allowed>,
                period.releaseTime < new Date() ? 'Slippet er publisert.' :
                    <Form.Form
                        key={period.id}
                        submitter={Submitter.bind(DestroyReleasePeriodSubmitter, { params: { id: period.id } })}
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

        <Form.Allowed submitter={CreatePricePeriodSubmitter}>
            <PopUp
                popUpKey="CreateNewPricePeriod"
                showButtonContent="Ny prisperiode"
                showButtonClass={buttonClassName()}
            >
                <PricePeriodForm closePopUpOnSuccess="CreateNewPricePeriod" />
            </PopUp>
        </Form.Allowed>

        {pricePeriods && <SimpleTable
            header={[
                'Startdato',
                'Endre',
                'Slett'
            ]}
            body={pricePeriods.map(period => [
                displayDate(period.validFrom, false),
                isPricePeriodReleased(period) ? '' :
                    <Form.Allowed key={period.id} submitter={UpdatePricePeriodSubmitter}>
                        <PopUp popUpKey={`UpdatePricePeriod${period.id}`} showButtonContent="Endre">
                            <PricePeriodForm period={period} closePopUpOnSuccess={`UpdatePricePeriod${period.id}`} />
                        </PopUp>
                    </Form.Allowed>,
                isPricePeriodReleased(period) ? 'Prisperioden er publisert.' :
                    <Form.Form
                        key={period.id}
                        submitter={Submitter.bind(DestroyPricePeriodSubmitter, { params: { id: period.id } })}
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
