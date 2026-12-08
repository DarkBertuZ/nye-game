import { isLocale, LOCALES } from '../i18n'
import { useT } from '../i18n/useT'
import { useGameStore } from '../store/gameStore'

export function LanguageSelect() {
  const t = useT()
  const language = useGameStore((state) => state.language)
  const setLanguage = useGameStore((state) => state.setLanguage)

  return (
    <select
      className="btn secondary"
      aria-label={t('language.label')}
      value={language}
      onChange={(event) => {
        if (isLocale(event.target.value)) setLanguage(event.target.value)
      }}
    >
      {LOCALES.map((locale) => (
        <option key={locale} value={locale}>
          {t(`language.${locale}`)}
        </option>
      ))}
    </select>
  )
}
