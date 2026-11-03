import { mailInboxOperations } from '@/services/mail/inbox/operations'
import { serverPage } from '@/app/ServerPage'
import type { PageOperationArgs } from '@/app/ServerPage'

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ alias: string }>) =>
        mailInboxOperations.readAlias({ params: { address: decodeURIComponent(params.alias) } }),
    metadata: alias => ({ title: alias.address }),
    render: () => (
        <div
            className="
                flex items-center justify-center h-full min-h-[200px] bg-surface-base rounded-round text-text-muted text-l
            "
        >
            <p>Velg en e-post</p>
        </div>
    ),
})

export default page
export { generateMetadata }
