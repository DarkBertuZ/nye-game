import { nl, type MessageKey } from './nl'

export type { MessageKey }

export type Params = Record<string, string | number>

export function translate(key: MessageKey, params?: Params): string {
  const template = nl[key]
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  )
}
