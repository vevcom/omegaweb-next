import { mailInboxOperations } from '@/services/mail/inbox/operations'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ alias: string }>) =>
        mailInboxOperations.readAlias({ params: { address: decodeURIComponent(params.alias) } }),
    metadata: () => ({ title: 'Mail' }),
    render: () => (
        <div
            className="
                flex items-center justify-center h-full min-h-[200px] bg-base-100 rounded-round text-base-content/80
                text-l
            "
        >
            <p>Velg en e-post</p>
        </div>
    ),
})

export default page
export { generateMetadata }
