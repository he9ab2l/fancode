import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { Check, Clock, Pause } from 'lucide-react'

function formatTimerClock(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

interface WorkspaceFocusTimerProps {
  problemId: string
  logStudySession: (problemId: string, minutes: number) => void
}

const WorkspaceFocusTimer = memo(function WorkspaceFocusTimer({
  problemId,
  logStudySession,
}: WorkspaceFocusTimerProps) {
  const [timerRunning, setTimerRunning] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [loggedToast, setLoggedToast] = useState('')
  const toastTimerRef = useRef<number | null>(null)

  useEffect(() => {
    if (!timerRunning) return
    const id = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000)
    return () => window.clearInterval(id)
  }, [timerRunning])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  const commitTimerSession = useCallback(() => {
    const mins = Math.max(1, Math.round(elapsedSeconds / 60))
    logStudySession(problemId, mins)
    setTimerRunning(false)
    setElapsedSeconds(0)
    setLoggedToast(`已记录 ${mins} 分钟`)
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null
      setLoggedToast('')
    }, 1800)
  }, [elapsedSeconds, logStudySession, problemId])

  return (
    <div className="hidden items-center gap-1 rounded-[var(--radius-sm)] bg-[var(--surface-2)]/70 px-1.5 py-0.5 md:flex">
      <button
        type="button"
        aria-label={timerRunning ? '暂停专注计时' : '开始专注计时'}
        title={timerRunning ? '暂停专注计时' : '开始专注计时'}
        onClick={() => setTimerRunning((v) => !v)}
        className="flex h-6 items-center gap-1 rounded-[var(--radius-xs)] px-1.5 font-mono text-[length:var(--text-xs)] text-[var(--ink-2)] transition-colors duration-[var(--m-in)] hover:bg-[var(--surface)] hover:text-[var(--ink)] cursor-pointer num"
      >
        {timerRunning ? <Pause className="h-3 w-3 text-[var(--accent-ink)]" /> : <Clock className="h-3 w-3 text-[var(--muted)]" />}
        <span>{loggedToast || formatTimerClock(elapsedSeconds)}</span>
      </button>
      {elapsedSeconds > 0 && (
        <button
          type="button"
          aria-label="记录本次专注时长"
          title="记录到今日学习时长"
          onClick={commitTimerSession}
          className="flex h-6 w-6 items-center justify-center rounded-[var(--radius-xs)] text-[var(--ok)] transition-colors duration-[var(--m-in)] hover:bg-[var(--ok-soft)] cursor-pointer"
        >
          <Check className="h-3 w-3" />
        </button>
      )}
    </div>
  )
})

export default WorkspaceFocusTimer
