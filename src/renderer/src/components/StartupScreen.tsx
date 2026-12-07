import { useState } from 'react'
import { AlertCircle, UserRound, X } from 'lucide-react'
import logo from '../../../../resources/icon.svg'
import { GoogleLogo } from './SettingsDialog'
import { useT } from '@/lib/i18n'
import { useStore } from '@/store'

/**
 * The startup window's page: only the sign-in panel. The window around it is frameless and
 * see-through, so the panel is all that shows. It's always dark (data-theme on the panel switches
 * the colour tokens), it can be dragged by its background, and ✕ closes the app.
 * "Remember me" skips this window next time.
 */
export function StartupScreen() {
  const signingIn = useStore((s) => s.signingIn)
  const signIn = useStore((s) => s.signIn)
  const cancelSignIn = useStore((s) => s.cancelSignIn)
  const enter = useStore((s) => s.enter)
  const error = useStore((s) => s.toast)
  const t = useT()
  const [remember, setRemember] = useState(true)

  return (
    // The padding leaves room inside the window for the panel's shadow.
    <div className="flex h-full items-center justify-center p-4">
      <div
        data-theme="dark"
        className="drag relative flex w-full flex-col rounded-2xl border border-border bg-surface px-8 pt-9 pb-6 text-fg shadow-[0_8px_24px_rgb(0_0_0/0.35)]"
      >
        <button
          type="button"
          onClick={() => window.close()}
          aria-label={t.common.close}
          title={t.common.close}
          className="no-drag absolute top-3 right-3 rounded-md p-1.5 text-subtle transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <X className="size-4" />
        </button>

        <div className="flex flex-col items-center text-center">
          <img src={logo} alt="" draggable={false} className="size-14" />
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">Dashprocess</h1>
          <p className="mt-1.5 text-[13.5px] text-muted">{t.startup.tagline}</p>
        </div>

        <div className="no-drag mt-7 flex flex-col gap-2.5">
          {signingIn ? (
            <div className="flex h-10 items-center justify-between rounded-lg border border-border bg-surface-2 px-3.5">
              <span className="text-[13px] text-muted">{t.settings.signingIn}</span>
              <button
                type="button"
                onClick={cancelSignIn}
                className="text-[13px] font-medium text-fg hover:text-accent-text"
              >
                {t.common.cancel}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={async () => {
                if (await signIn()) enter('google', remember)
              }}
              className="flex h-10 items-center justify-center gap-2.5 rounded-lg bg-white text-[14px] font-medium text-[#1f1f1f] shadow-sm transition-colors hover:bg-[#f1f3f4] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&_svg]:size-[18px]"
            >
              <GoogleLogo />
              {t.settings.signIn}
            </button>
          )}

          <div className="flex items-center gap-3 py-1 text-[12px] text-subtle">
            <span className="h-px flex-1 bg-border" />
            {t.startup.or}
            <span className="h-px flex-1 bg-border" />
          </div>

          <button
            type="button"
            disabled={signingIn}
            onClick={() => enter('guest', remember)}
            className="flex h-10 items-center justify-center gap-2 rounded-lg border border-border bg-surface-2 text-[14px] font-medium text-fg transition-colors hover:border-border-strong hover:bg-column focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
          >
            <UserRound className="size-4 text-muted" />
            {t.startup.guest}
          </button>

          <label className="mt-2 flex cursor-pointer items-center justify-center gap-2 text-[13px] text-muted select-none">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="size-4 cursor-pointer accent-[var(--accent)]"
            />
            {t.startup.remember}
          </label>
        </div>

        {error && (
          <p
            role="alert"
            className="no-drag mt-4 flex items-start gap-2 rounded-lg bg-danger-soft px-3 py-2 text-[12.5px] text-danger"
          >
            <AlertCircle className="mt-px size-4 shrink-0" />
            {error}
          </p>
        )}

        <p className="mt-5 border-t border-border pt-4 text-center text-[12px] text-subtle">
          {t.startup.privacy}
        </p>
      </div>
    </div>
  )
}
