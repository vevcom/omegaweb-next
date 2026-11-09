import MailBody from './MailBody'
import ReplyForm from './ReplyForm'
import { mailInboxOperations } from '@/services/mail/inbox/operations'
import { aliasHref } from '@/app/(omegaweb)/mail/aliasPath'
import { serverPage } from '@/app/ServerPage'
import Date from '@/components/Date/Date'
import SiteLink from '@/components/SiteLink/SiteLink'
import { notFound } from 'next/navigation'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faArrowLeft, faPaperclip } from '@fortawesome/free-solid-svg-icons'
import type { PageOperationArgs } from '@/app/ServerPage'

function displaySize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} kB`
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

const { page, generateMetadata } = serverPage({
    operation: async ({ params }: PageOperationArgs<{ alias: string, mailId: string }>) => {
        const address = decodeURIComponent(params.alias)
        const mailId = Number(params.mailId)
        if (!Number.isInteger(mailId)) notFound()
        const mail = await mailInboxOperations.readMail({ params: { address, mailId } })
        return { address, mail }
    },
    metadata: () => ({ title: 'Mail' }),
    render: ({ data: { address, mail } }) => (
        <article className="flex flex-col gap-4 min-h-full p-4 text-base-content">
            <header className="flex flex-col gap-2 pb-4 border-b border-base-300">
                <SiteLink
                    href={aliasHref(address)}
                    className="
                        hidden self-start gap-2 py-2 px-4 rounded-inner bg-base-200 text-base-content no-underline
                        transition-colors duration-300
                        hover:bg-base-300
                        max-mobile:inline-flex max-mobile:items-center
                    "
                >
                    <FontAwesomeIcon icon={faArrowLeft} /> Tilbake
                </SiteLink>
                <h2 className="m-0 text-xl text-base-content wrap-anywhere">{mail.subject}</h2>
                <div className="flex flex-wrap justify-between gap-2 wrap-anywhere">
                    <div>
                        <strong>{mail.fromName}</strong> &lt;{mail.fromAddress}&gt;
                        <div className="text-s text-base-content/80">
                            Til: {mail.to.join(', ')}
                            {mail.cc.length > 0 && <> · Kopi: {mail.cc.join(', ')}</>}
                        </div>
                    </div>
                    <span className="text-s text-base-content/80"><Date date={mail.receivedAt} /></span>
                </div>
            </header>

            <MailBody textBody={mail.textBody} htmlBody={mail.htmlBody} />

            {mail.attachments.length > 0 && (
                <footer className="flex flex-wrap gap-2">
                    {mail.attachments.map(attachment => (
                        <span
                            key={attachment.id}
                            className="inline-flex items-center gap-2 py-2 px-4 rounded-inner bg-base-200"
                        >
                            <FontAwesomeIcon icon={faPaperclip} />
                            {attachment.filename}
                            <small className="text-base-content/80">{displaySize(attachment.size)}</small>
                        </span>
                    ))}
                </footer>
            )}

            {mail.replies.map(reply => (
                <section
                    key={reply.id}
                    className="
                        flex flex-col gap-2 p-4 rounded-inner bg-base-200 text-base-content border-l-[3px] border-success
                    "
                >
                    <div className="flex flex-wrap items-center justify-between gap-2 wrap-anywhere">
                        <span>
                            Svar fra <strong>{reply.authorName ?? 'Slettet bruker'}</strong> til {reply.to}
                        </span>
                        <span className="text-s text-base-content/80"><Date date={reply.sentAt} /></span>
                    </div>
                    <div className="whitespace-pre-wrap wrap-anywhere leading-normal">{reply.textBody}</div>
                </section>
            ))}

            <ReplyForm address={address} mailId={mail.id} to={mail.replyAddress} />
        </article>
    ),
})

export default page
export { generateMetadata }
