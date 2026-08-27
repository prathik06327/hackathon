import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import App from '@/App'

let root: Root | null = null

export async function mount(container: HTMLElement) {
  await act(async () => {
    root = createRoot(container)
    root.render(<App />)
  })
}

export async function flush(fn: () => void) {
  await act(async () => {
    fn()
  })
}

export async function unmount() {
  await act(async () => {
    root?.unmount()
  })
}
