/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DATA_SOURCE?: 'local' | 'http'
  readonly VITE_API_URL?: string
  readonly VITE_EVENT_SLUG?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
