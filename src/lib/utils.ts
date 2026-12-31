import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** 合并 Tailwind 类名并自动消解冲突 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const UNTITLED_NOTE_TITLE = '未命名笔记'
export const UNTITLED_WHITEBOARD_TITLE = '未命名白板'

/** 返回非空展示标题；为空或纯空白时回退到给定默认文案 */
export function getDisplayTitle(title: string | undefined | null, fallback: string): string {
  const trimmed = title?.trim()
  return trimmed ? trimmed : fallback
}
