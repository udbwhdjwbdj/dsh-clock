// dsh-clock host half: registers the dsh-clock settings namespace so the
// browser half can read/write color / blinkPeak / enabled. The plugin itself
// is pure browser UI — there is no server logic beyond the settings section.
import { installSettingsSection, settingsNamespace } from '@deepseek-ai/dsh-settings'
import z from 'schemastery'

/** Stable Cordis plugin name. */
export const name = 'dsh-clock'

/** Required services: none — the settings section rides the scoped fiber. */
export const inject = []

/** Plugin config schema: defaults for the settings namespace composition layer. */
export const Config = z.object({
  /** Master switch for the clock. */
  enabled: z.boolean().default(true),
  /** Text color of the clock (any CSS color token, e.g. #9aa0a6 / red / rgb(...)). */
  color: z.string().default('#9aa0a6'),
  /** Blink the red peak-hour lamp (北京 9-12 & 14-18) when true. */
  blinkPeak: z.boolean().default(true),
})

/** Base (composition-layer) values for the settings namespace. */
const base = { enabled: true, color: '#9aa0a6', blinkPeak: true }

/**
 * Register the dsh-clock settings namespace. The clock is a browser-side
 * surface; this host body only makes its preferences durable and inspectable.
 * @param ctx - host plugin context.
 * @param config - resolved plugin config (schema defaults applied by the loader).
 */
export function apply(ctx, config = {}) {
  let current = () => config ?? {}
  installSettingsSection(ctx, settingsNamespace('dsh-clock'), Config, base, {
    setSource: (source) => {
      current = source
    },
    onChange: () => {
      // Pure browser UI: nothing host-side derives from the section.
    },
  })
}
