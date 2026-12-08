import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** 合并 Tailwind 类名并自动消解冲突 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** 尊重系统「减少动态效果」设置 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** 识别平台以展示符合本机习惯的快捷键（Windows/Linux 用 Ctrl+，macOS 用 ⌘） */
export const isMacPlatform =
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)

export function formatShortcut(key: string): string {
  return isMacPlatform ? `⌘${key}` : `Ctrl+${key}`
}
