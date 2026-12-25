import { useRef, useState } from 'react'
import { FLOWERS, type FlowerId } from '../flowers'
import { flowerUrl, type Dedication } from '../personalization/params'
import { canShareNatively, copyLink, shareNatively, shareText, whatsappUrl } from '../sharing/share'
import { Dialog } from './Dialog'

export function ShareSheet({ flower, dedication, onClose }: { flower: FlowerId; dedication: Dedication; onClose: () => void }) {
  const copyFor = FLOWERS[flower]
  const url = flowerUrl(flower, dedication)
  const field = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual' | 'failed'>('idle')

  const copy = async () => {
    if (await copyLink(url)) return setStatus('copied')
    field.current?.select()
    setStatus('manual')
  }
  const native = async () => {
    if ((await shareNatively(copyFor, url)) === 'failed') setStatus('failed')
  }

  return (
    <Dialog title={`Share this ${copyFor.name}`} onClose={onClose}>
      <h2 className="font-script text-5xl leading-tight text-blush">{dedication.to ? `Send it to ${dedication.to}` : `Send this ${copyFor.name}`}</h2>
      <blockquote className="mt-4 text-lg italic leading-relaxed text-white/80">{shareText(copyFor)}</blockquote>
      <div className="mt-6 grid gap-3">
        {canShareNatively() && <button type="button" className="primary-button" onClick={native}>Share…</button>}
        <a className={canShareNatively() ? 'glass-button' : 'primary-button'} href={whatsappUrl(copyFor, url)} target="_blank" rel="noopener noreferrer">
          <WhatsAppIcon /> Send on WhatsApp
        </a>
        <div className="flex items-stretch gap-2">
          <input ref={field} readOnly value={url} aria-label={`Link to this ${copyFor.name}`} className="field mt-0! min-w-0 flex-1 text-base!" onFocus={(e) => e.target.select()} />
          <button type="button" className="glass-button shrink-0" onClick={copy}>{status === 'copied' ? 'Copied' : 'Copy link'}</button>
        </div>
      </div>
      <p role="status" className="mt-3 min-h-6 text-base text-white/75">
        {status === 'copied' && 'Link copied. Paste it anywhere.'}
        {status === 'manual' && 'Your browser blocked copying. The link is selected, so copy it by hand.'}
        {status === 'failed' && 'Sharing didn’t open. Use WhatsApp or copy the link instead.'}
      </p>
    </Dialog>
  )
}

const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="currentColor" aria-hidden="true">
    <path d="M12 2a9.9 9.9 0 0 0-8.5 15L2 22l5.2-1.4A9.9 9.9 0 1 0 12 2Zm0 18.1c-1.6 0-3-.4-4.3-1.2l-.3-.2-3.1.8.8-3-.2-.3A8.1 8.1 0 1 1 12 20.100Zm4.500-6.100c-.2-.1-1.500-.7-1.700-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-1.300-.6-2.300-1.300-3.200-2.800-.2-.3 0-.4.1-.6l.5-.6c.1-.2 0-.4 0-.5l-.8-1.900c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.8.8-1 1.900-.6 3 .5 1.500 1.600 3 3.300 4.300 2.300 1.700 3.900 1.800 4.900 1.400.8-.3 1.400-1 1.500-1.600.1-.5 0-.8-.3-1Z" />
  </svg>
)
