'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { Download, Share, X } from 'lucide-react'

// "Install app" button. Android / desktop Chrome and Edge show the real install prompt;
// iPhone Safari has no prompt, so we show the two taps instead. Hidden once installed.

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const subscribe = () => () => {}

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function isIos() {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

export function InstallAppButton() {
  const standalone = useSyncExternalStore(subscribe, isStandalone, () => true)
  const ios = useSyncExternalStore(subscribe, isIos, () => false)
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(false)
  const [showHelp, setShowHelp] = useState(false)

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setPromptEvent(e as InstallPromptEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setPromptEvent(null)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (standalone || installed) return null

  async function handleClick() {
    if (!promptEvent) {
      setShowHelp(true)
      return
    }
    await promptEvent.prompt()
    await promptEvent.userChoice.catch(() => null)
    setPromptEvent(null)
  }

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={handleClick}
        className="flex w-full min-h-11 items-center justify-center gap-2 rounded-xl border border-white/60 bg-white/70 px-4 text-sm font-medium text-slate-800 shadow-sm hover:bg-white"
      >
        <Download className="h-4 w-4" /> Install app
      </button>

      {showHelp && (
        <div role="dialog" aria-label="How to install" className="glass relative mt-3 p-4 text-sm text-slate-700">
          <button
            type="button"
            onClick={() => setShowHelp(false)}
            aria-label="Close"
            className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center text-slate-500 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
          <p className="pr-8 font-medium text-slate-900">Add this app to your phone</p>
          {ios ? (
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>
                Open this page in <strong>Safari</strong>.
              </li>
              <li>
                Tap the Share button <Share className="inline h-4 w-4 align-text-bottom" /> at the bottom of the screen.
              </li>
              <li>
                Choose <strong>Add to Home Screen</strong>, then <strong>Add</strong>.
              </li>
            </ol>
          ) : (
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>
                Open this page in <strong>Chrome</strong>.
              </li>
              <li>
                Tap the <strong>⋮</strong> menu at the top right.
              </li>
              <li>
                Choose <strong>Install app</strong> (or <strong>Add to Home screen</strong>).
              </li>
            </ol>
          )}
        </div>
      )}
    </div>
  )
}
