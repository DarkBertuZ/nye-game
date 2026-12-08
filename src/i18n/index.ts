import { en } from './en'
import { li } from './li'
import { nl, type MessageKey, type Messages } from './nl'

export type Locale = 'nl' | 'en' | 'li'
export type { MessageKey, Messages }

export const LOCALES: Locale[] = ['nl', 'en', 'li']
export const DEFAULT_LOCALE: Locale = 'nl'

const dictionaries: Record<Locale, Partial<Messages>> = { nl, en, li }

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as string[]).includes(value)
}

export type Params = Record<string, string | number>

export function translate(locale: Locale, key: MessageKey, params?: Params): string {
  const template = dictionaries[locale][key] ?? nl[key]
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  )
}
