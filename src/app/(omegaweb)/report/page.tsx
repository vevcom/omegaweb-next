import { reportClientCapabilities } from '@/capabilities/report/clientCapabilities'
import { reportOperations } from '@/services/report/operations'
import Article from '@/cms/Article/Article'
import { ClientCapabilities } from '@/capabilities/clientCapabilities'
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
    metadata: () => ({ title: 'Varsling' }),
    render: ({ data: article }) => (
        <PageWrapper transparent hideTitle className={reportPageClassName}>
            <Article
                islands
                article={article}
                capabilities={ClientCapabilities.bind(ClientCapabilities.under(reportClientCapabilities, 'article'), {
                    authorizerData: {
                        coverImage: { linkedImageCollection: null },
                        sections: { cmsImage: { linkedImageCollection: null } },
                    },
                })}
            />
        </PageWrapper>
    ),
})

export default page
export { generateMetadata }
