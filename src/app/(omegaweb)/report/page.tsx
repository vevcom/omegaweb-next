import { ReportArticleEditor } from './reportEditor'
import { reportOperations } from '@/services/report/operations'
import Article from '@/cms/Article/Article'
import { reportCapabilities } from '@/capabilities/report/capabilities'
import PageWrapper from '@/components/PageWrapper/PageWrapper'
import { serverPage } from '@/app/ServerPage'

// The article's own hero heading. The doubled class (&&) out-ranks PageWrapper's [&_h1] rules on the
// same element instead of tying with them and leaving the winner to stylesheet order.
const reportPageClassName = `
    [&&_h1]:text-center [&&_h1]:text-[clamp(2.5em,12vw,6em)] [&&_h1]:font-secondary [&&_h1]:normal-case [&&_h1]:my-[0.2em]
    [&&_h1]:mx-0 [&&_h1]:hyphens-auto
`

const { page, generateMetadata } = serverPage({
    operation: async () => reportOperations.read({}),
    capabilities: () => ({
        canEdit: { capability: reportCapabilities.article.update },
    }),
    metadata: () => ({ title: 'Varsling' }),
    render: ({ data: article, capabilities }) => (
        <PageWrapper transparent hideTitle className={reportPageClassName}>
            <ReportArticleEditor image={{ authorizerData: { linkedImageCollection: null } }}>
                <Article
                    islands
                    article={article}
                    capabilities={capabilities}
                />
            </ReportArticleEditor>
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
