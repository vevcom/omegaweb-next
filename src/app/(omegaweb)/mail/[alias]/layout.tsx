import MailPanes from './MailPanes'
import { mailInboxOperations } from '@/services/mail/inbox/operations'
import { serverLayout } from '@/app/ServerPage'
import type { LayoutOperationArgs } from '@/app/ServerPage'

export default serverLayout({
    operation: async ({ params }: LayoutOperationArgs<{ alias: string }>) => {
        const address = decodeURIComponent(params.alias)
        const [alias, mails] = await Promise.all([
            mailInboxOperations.readAlias({ params: { address } }),
            mailInboxOperations.readMails({ params: { address } }),
        ])
        return { alias, mails }
    },
    render: ({ data, children }) => (
        <MailPanes alias={data.alias} mails={data.mails}>
            {children}
        </MailPanes>
    ),
})
