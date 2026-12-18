import ChangeName from './ChangeName'
import OmbulAdmin from './OmbulAdmin'
import { OmbulParagraphSubmitter } from '@/app/(omegaweb)/ombul/ombulSubmitters'
import ButtonLink from '@/components/UI/ButtonLink'
import { buttonClassName } from '@/components/UI/buttonClassName'
import { ombulOperations } from '@/services/ombul/operations'
import { licenseOperations } from '@/services/licenses/operations'
import PdfDocument from '@/components/PdfDocument/PdfDocument'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import CmsParagraph from '@/components/Cms/CmsParagraph/CmsParagraph'
import { ParagraphEditor } from '@/components/Cms/CmsParagraph/DeclaredParagraphEditor'
import Image from '@/components/Image/Image'
import PopUp from '@/components/PopUp/PopUp'
import { ombulCapabilities } from '@/capabilities/ombul/capabilities'
import { serverPage } from '@/app/ServerPage'
import { decodeVevenUriHandleError } from '@/lib/urlEncoding'
import { appHref } from '@/lib/sites/href'
import { storeFilePath } from '@/services/store/paths'
import { notFound } from 'next/navigation'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ yearAndName: string[] }>) => {
        if (params.yearAndName.length !== 2) notFound()

        const [ombul, licenses] = await Promise.all([
            ombulOperations.read({
                params: {
                    id: decodeVevenUriHandleError(params.yearAndName[1]),
                },
            }),
            licenseOperations.readAll({}),
        ])
        return { ombul, licenses }
    },
    capabilities: () => ({
        canUpdateParagraph: { capability: ombulCapabilities.updateParagraphContent },
    }),
    metadata: ({ ombul }) => ({ title: ombul.name }),
    render: ({ data: { ombul, licenses }, capabilities }) => {
        const path = appHref(storeFilePath('OMBUL', ombul.fsLocation))

        return (
            <PageWrapper hideTitle className="[&_h1]:normal-case!">
                <div className="mb-6 flex flex-row flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                        <ChangeName ombul={ombul} />
                        <p className="mt-1 text-base-content/80 text-m">{ombul.year} &middot; utgave {ombul.issueNumber}</p>
                        {ombul.description && <p className="mt-2 max-w-[75ch]">{ombul.description}</p>}
                    </div>
                    {/* Beside the title rather than in the wrapper's header slot, which sits above it -
                        the actions would otherwise be read before the issue they act on. */}
                    <div className="flex flex-row flex-wrap items-center gap-2">
                        <a className={buttonClassName({ className: 'm-0!' })} href={path} download>Last ned</a>
                        <ButtonLink color="neutral" className="m-0!" href={path} target="blank">Åpne i ny fane</ButtonLink>
                        <PopUp
                            popUpKey={`OmbulPdfViewer${ombul.id}`}
                            showButtonClass={buttonClassName({ color: 'neutral', className: 'm-0!' })}
                            showButtonContent="Les PDF"
                        >
                            <PdfDocument src={path} className="block w-[min(calc(100vw-4rem),calc(130svh-6rem))]" />
                        </PopUp>
                    </div>
                </div>

                <div className="
                    grid grid-cols-[calc(33*var(--gap))_1fr] items-start gap-6
                    max-mobile:grid-cols-1
                ">
                    {/* The cover itself rather than an OmbulCover card: on this page that card linked
                        back to the page you are already on and repeated the name and issue printed
                        right above it. */}
                    <div className="
                        relative w-full max-w-[calc(33*var(--gap))] aspect-[5/7] rounded-round overflow-hidden bg-base-200
                        [&_div]:absolute [&_div]:inset-0 [&_div]:w-full [&_div]:h-full
                        [&_img]:w-full [&_img]:h-full [&_img]:object-cover
                    ">
                        <Image image={ombul.coverImage} width={260} />
                    </div>
                    <CmsParagraph
                        className="max-w-[75ch]"
                        capabilities={{ canEdit: capabilities.canUpdateParagraph }}
                        cmsParagraph={ombul.paragraph}
                        editor={<OmbulParagraphSubmitter implementationParams={{ ombulId: ombul.id }}>
                            <ParagraphEditor cmsParagraph={ombul.paragraph} />
                        </OmbulParagraphSubmitter>}
                    />
                </div>

                <OmbulAdmin ombul={ombul} licenses={licenses} />
            </PageWrapper>
        )
    },
})

export default page
export { generateMetadata }
