import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import maimaiImage from '../../public/characters/maimai.png'
import { workmates } from '../data/workmates'
import { findCuratedAnswer } from '../lib/curatedChat'
import { getActivityForMinute, getLocalMinute } from '../lib/time'

const maimai = workmates.find(({ id }) => id === 'maimai')!
const onlineErrors = {
  disabled: '远程录音室还没接通。你可以先问我正在做什么，或者做播客能不能赚钱。',
  network: '我这边没连上。检查一下网络，再发送一次吧。',
  timeout: '我刚才没来得及回复。再发送一次试试？',
  busy: '这会儿有点忙，过一会儿再问我吧。',
  quota: '今天的 AI 问答次数用完了。你还可以问我正在做什么。',
  service: '远程录音室暂时没回音。稍后可以再试。',
}

type OnlineResult = { answer: string } | { error: keyof typeof onlineErrors }
const scenes = import.meta.glob('../../public/scenes/maimai/*01.png', {
  eager: true,
  import: 'default',
  query: '?url',
}) as Record<string, string>

const simulationStart = Number(new URLSearchParams(window.location.search).get('startTime'))
const clockStart = Date.now()

function timeLabel(minute: number) {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
}

const previewSlots = maimai.activities.map(({ label, startMinute, endMinute }) => ({
  minute: startMinute,
  label: `${timeLabel(startMinute)}–${timeLabel(endMinute)}  ${label}`,
}))

function currentActivity(useSimulation: boolean) {
  const now = useSimulation && simulationStart ? new Date(simulationStart + Date.now() - clockStart) : new Date()
  return getActivityForMinute(maimai, getLocalMinute(now))
}

declare global {
  interface Window {
    elsewisePet: {
      openMenu: (slots: typeof previewSlots, selectedMinute: number | null) => void
      focusInput: (active: boolean) => Promise<void>
      askOnline: (question: string, activityId: string) => Promise<OnlineResult>
      startDrag: () => void
      drag: (dx: number, dy: number) => void
      endDrag: () => void
      onResume: (callback: () => void) => () => void
      onPreviewTime: (callback: (minute: number | null) => void) => () => void
    }
  }
}

export function DesktopPet() {
  const dragStart = useRef<{ x: number; y: number; at: number; moved: boolean } | null>(null)
  const [showDetails, setShowDetails] = useState(false)
  const useSimulation = useRef(true)
  const [clockActivity, setClockActivity] = useState(() => currentActivity(true))
  const [previewMinute, setPreviewMinute] = useState<number | null>(null)
  const activity = previewMinute === null ? clockActivity : getActivityForMinute(maimai, previewMinute)
  const [reaction, setReaction] = useState<{ activityId: string; text: string } | null>(null)
  const [showChatPrompt, setShowChatPrompt] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [answer, setAnswer] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const requestPending = useRef(false)
  const input = useRef<HTMLInputElement>(null)
  const answerTimer = useRef<number | undefined>(undefined)
  const reactionTimer = useRef<number | undefined>(undefined)
  const [missingScene, setMissingScene] = useState('')
  const scene = scenes[`../../public/scenes/maimai/${activity.id}01.png`]
  const bubble = previewMinute !== null ? activity.bubble : reaction?.activityId === activity.id ? reaction.text : null

  useEffect(() => {
    if (!editing) return
    const closeEditor = () => setEditing(false)
    window.addEventListener('blur', closeEditor)
    void window.elsewisePet.focusInput(true).then(() => input.current?.focus())
    return () => {
      window.removeEventListener('blur', closeEditor)
      void window.elsewisePet.focusInput(false)
    }
  }, [editing])

  useEffect(() => {
    const refresh = () => setClockActivity(currentActivity(useSimulation.current))
    const interval = window.setInterval(refresh, 1000)
    const unsubscribe = window.elsewisePet.onResume(refresh)
    const unsubscribePreview = window.elsewisePet.onPreviewTime((minute) => {
      setPreviewMinute(minute)
      setReaction(null)
      setShowChatPrompt(false)
      setEditing(false)
      setAnswer(null)
      setShowDetails(false)
      window.clearTimeout(reactionTimer.current)
      if (minute === null) {
        useSimulation.current = false
        refresh()
      }
    })
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(interval)
      window.clearTimeout(reactionTimer.current)
      window.clearTimeout(answerTimer.current)
      document.removeEventListener('visibilitychange', refresh)
      unsubscribe()
      unsubscribePreview()
    }
  }, [])

  function showAnswer(text: string) {
    setAnswer(text)
    setReaction(null)
    window.clearTimeout(answerTimer.current)
    answerTimer.current = window.setTimeout(() => setAnswer(null), 15_000)
  }

  async function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const question = draft.trim()
    if (!question || requestPending.current) return

    const activityNow = previewMinute === null ? currentActivity(useSimulation.current) : activity
    const localAnswer = findCuratedAnswer(question, { ...maimai, currentActivity: activityNow }, { fallbackForUnknownFacts: false })
    if (localAnswer) {
      showAnswer(localAnswer)
      setDraft('')
      input.current?.focus()
      return
    }

    requestPending.current = true
    setPending(true)
    setAnswer(null)
    window.clearTimeout(answerTimer.current)
    try {
      const result = await window.elsewisePet.askOnline(question, activityNow.id)
      if ('answer' in result) {
        showAnswer(result.answer)
        setDraft('')
      } else {
        showAnswer(onlineErrors[result.error])
      }
    } catch {
      showAnswer(onlineErrors.service)
    } finally {
      requestPending.current = false
      setPending(false)
      input.current?.focus()
    }
  }

  return (
    <main className="pet" aria-label="Elsewise 桌宠" onPointerLeave={() => setShowDetails(false)}>
      <img
        className="pet-image"
        src={scene && missingScene !== scene ? scene : maimaiImage}
        alt={`${maimai.name}正在${activity.label}`}
        draggable={false}
        onError={() => { if (scene) setMissingScene(scene) }}
        onPointerEnter={() => setShowDetails(true)}
        onPointerDown={(event) => {
          if (event.button !== 0 || !event.isPrimary) return
          dragStart.current = { x: event.screenX, y: event.screenY, at: performance.now(), moved: false }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          const start = dragStart.current
          if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) return
          const dx = Math.round(event.screenX - start.x)
          const dy = Math.round(event.screenY - start.y)
          if (!start.moved) {
            if (Math.hypot(dx, dy) < 5) return
            start.moved = true
            window.elsewisePet.startDrag()
            setReaction(null)
            setShowChatPrompt(false)
            setEditing(false)
            setAnswer(null)
          }
          window.elsewisePet.drag(dx, dy)
        }}
        onPointerUp={(event) => {
          const start = dragStart.current
          if (event.button !== 0 || !start || start.moved || performance.now() - start.at > 500) return
          setShowChatPrompt(true)
          setAnswer(null)
          if (previewMinute !== null) return
          const clickedActivity = currentActivity(useSimulation.current)
          setClockActivity(clickedActivity)
          setReaction({ activityId: clickedActivity.id, text: clickedActivity.bubble })
          window.clearTimeout(reactionTimer.current)
          reactionTimer.current = window.setTimeout(() => setReaction(null), 10_000)
        }}
        onLostPointerCapture={() => {
          if (dragStart.current?.moved) window.elsewisePet.endDrag()
          dragStart.current = null
        }}
        onContextMenu={(event) => {
          event.preventDefault()
          setShowDetails(false)
          setReaction(null)
          setShowChatPrompt(false)
          setEditing(false)
          setAnswer(null)
          window.elsewisePet.openMenu(previewSlots, previewMinute)
        }}
      />
      {pending ? (
        <div className="pet-card" role="status">
          <strong>{maimai.name}</strong>
          <p>我想想怎么说……</p>
        </div>
      ) : answer ? (
        <div className="pet-card pet-answer" role="status">
          <strong>{maimai.name}</strong>
          <p>{answer}</p>
        </div>
      ) : bubble ? (
        <div className="pet-card" role="status">
          <strong>{previewMinute === null ? activity.label : `预览 ${timeLabel(previewMinute)} · ${activity.label}`}</strong>
          <p>{bubble}</p>
        </div>
      ) : showDetails && (
        <div className="pet-card">
          <strong>{maimai.name}</strong>
          <p>{maimai.background} · {maimai.workMode}</p>
        </div>
      )}
      {editing ? (
        <form className="pet-chat-input" onSubmit={(event) => { void submitQuestion(event) }}>
          <input
            ref={input}
            aria-label={`你想了解${maimai.name}什么？`}
            placeholder={`你想了解${maimai.name}什么？`}
            maxLength={1000}
            readOnly={pending}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || event.keyCode === 229) return
              if (event.key === 'Escape') {
                event.preventDefault()
                setEditing(false)
              } else if (event.key === 'Enter') {
                event.preventDefault()
                event.currentTarget.form?.requestSubmit()
              }
            }}
          />
          <button type="submit" disabled={pending || !draft.trim()}>发送</button>
        </form>
      ) : showChatPrompt && (
        <button
          className="pet-chat-prompt"
          type="button"
          onClick={() => setEditing(true)}
        >
          你想了解{maimai.name}什么？
        </button>
      )}
    </main>
  )
}
