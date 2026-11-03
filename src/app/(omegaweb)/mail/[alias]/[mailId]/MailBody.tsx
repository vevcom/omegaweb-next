type PropTypes = {
    textBody: string
    /** Untrusted HTML from the sender. */
    htmlBody: string | null
}

// Blocks everything the mail could load or run: no scripts, no remote images (tracking pixels),
// no fonts or frames. Inline styles and embedded images are allowed so mail still looks right.
const contentSecurityPolicy = "default-src 'none'; style-src 'unsafe-inline'; img-src data: cid:"

/**
 * Renders a mail's body. HTML goes in a sandboxed iframe without scripts, which gives it an opaque
 * origin, so it can neither read the page nor act as the user. Links open as normal new tabs. Sanitizing it on
 * ingest (e.g. with DOMPurify) is still worth doing on top.
 */
export default function MailBody({ textBody, htmlBody }: PropTypes) {
    if (!htmlBody) {
        return <div className="whitespace-pre-wrap wrap-anywhere leading-normal">{textBody}</div>
    }

    const document = '<!doctype html><html><head><meta charset="utf-8">'
        + `<meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy}">`
        + '<base target="_blank">'
        + '<style>body{margin:0;padding:8px;font-family:sans-serif;color:#222;background:#fff}</style>'
        + `</head><body>${htmlBody}</body></html>`

    return <iframe
        className="grow w-full min-h-[300px] border-none rounded-inner bg-white"
        sandbox="allow-popups allow-popups-to-escape-sandbox"
        srcDoc={document}
        title="E-postinnhold"
    />
}
