import MailSidebar from './MailSidebar'
import { mailInboxOperations } from '@/services/mail/inbox/operations'
import { serverLayout } from '@/app/ServerPage'

export default serverLayout({
    operation: () => mailInboxOperations.readAliases({}),
    render: ({ data: aliases, children }) => (
        <div className="
            flex gap-2 max-w-full p-0
            max-mobile:flex-col
        ">
            <div
                className="
                    shrink-0 w-[250px] h-[calc(100dvh-56px-26px)] overflow-y-auto bg-surface-base rounded-round
                    max-mobile:w-auto max-mobile:h-auto
                "
            >
                <MailSidebar aliases={aliases} />
            </div>
            <div className="
                grow min-w-0 h-[calc(100dvh-56px-26px)]
                max-mobile:h-auto
            ">
                {children}
            </div>
        </div>
    ),
})
