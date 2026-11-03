import MailSidebar from './MailSidebar'
import { mailInboxOperations } from '@/services/mail/inbox/operations'
import { serverLayout } from '@/app/ServerPage'

export default serverLayout({
    operation: () => mailInboxOperations.readAliases({}),
    render: ({ data: aliases, children }) => (
        <div className="
            flex gap-2 h-full max-w-full p-0
            max-mobile:flex-col max-mobile:gap-0
        ">
            <MailSidebar aliases={aliases} />
            <div className="
                grow min-w-0 min-h-0
                max-mobile:has-[[data-inbox-picker]]:hidden
            ">
                {children}
            </div>
        </div>
    ),
})
