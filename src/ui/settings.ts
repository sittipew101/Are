import { createContext, useContext } from 'react'
import { DEFAULT_SETTINGS } from '../data/repo'
import type { Settings } from '../data/db'

export const SettingsContext = createContext<Settings>(DEFAULT_SETTINGS)
export const useSettings = () => useContext(SettingsContext)
