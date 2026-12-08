import { useCallback } from 'react'
import { useGameStore } from '../store/gameStore'
import { translate, type MessageKey, type Params } from './index'

export function useT() {
  const language = useGameStore((state) => state.language)
  return useCallback(
    (key: MessageKey, params?: Params) => translate(language, key, params),
    [language],
  )
}
