'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  Activity,
  ArrowLeft,
  Brain,
  Check,
  CheckCircle2,
  FlaskConical,
  Home,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { signInWithGoogle } from '@/app/login/actions'
import { ConsistencyHeatmap } from '@/components/dashboard/consistency-heatmap'
import { DayDial, type DayDialSlot } from '@/components/day-dial/day-dial'
import { BiomarkerCard } from '@/components/labs/biomarker-card'
import { Footer } from '@/components/layout/footer'
import { PublicHeader } from '@/components/layout/public-header'
import { Button } from '@/components/ui/button'
import { PageContainer } from '@/components/ui/page-container'
import { SectionCard } from '@/components/ui/section-card'
import { StatTile } from '@/components/ui/stat-tile'
import {
  DEMO_BIOMARKERS,
  DEMO_COACH_QA,
  DEMO_DOSES,
  DEMO_SLOT_ORDER,
  buildDemoDayDialSlots,
  buildDemoHeatmapData,
  createInitialDemoTakenMap,
  resolveDemoCoachReply,
} from '@/lib/demo-fixtures'
import { cn } from '@/lib/utils'

interface DemoCoachMessage {
  id: string
  sender: 'user' | 'coach'
  text: string
  badge?: string
}

export default function DemoPage() {
  const [takenMap, setTakenMap] = React.useState<Record<string, boolean>>(() =>
    createInitialDemoTakenMap()
  )
  const [activeSlot, setActiveSlot] = React.useState<DayDialSlot | 'All'>('All')
  const [lastUndoId, setLastUndoId] = React.useState<string | null>(null)
  const [timeRanges, setTimeRanges] = React.useState<
    Record<string, 'W' | 'M' | 'Q' | 'Y' | 'ALL'>
  >({})
  const [coachInput, setCoachInput] = React.useState('')
  const [coachMessages, setCoachMessages] = React.useState<DemoCoachMessage[]>(() => [
    {
      id: 'demo-welcome',
      sender: 'coach',
      badge: 'Local Fixture',
      text: 'Ask about timing windows, mineral spacing, or overlap in this sample stack. Responses are generated locally from demo fixtures with zero AI or database calls.',
    },
  ])

  const dialSlots = React.useMemo(
    () => buildDemoDayDialSlots(DEMO_DOSES, takenMap),
    [takenMap]
  )

  const takenCount = React.useMemo(
    () => DEMO_DOSES.filter((d) => Boolean(takenMap[d.id])).length,
    [takenMap]
  )

  const totalDoses = DEMO_DOSES.length
  const adherencePct = Math.round((takenCount / totalDoses) * 100)

  const heatmapData = React.useMemo(
    () => buildDemoHeatmapData(adherencePct),
    [adherencePct]
  )

  const avg28dPct = React.useMemo(() => {
    if (heatmapData.length === 0) return 0
    const total = heatmapData.reduce((sum, item) => sum + item.percentage, 0)
    return Math.round(total / heatmapData.length)
  }, [heatmapData])

  const visibleDoses = React.useMemo(
    () =>
      activeSlot === 'All'
        ? DEMO_DOSES
        : DEMO_DOSES.filter((d) => d.slot === activeSlot),
    [activeSlot]
  )

  const lastUndoDose = React.useMemo(
    () => DEMO_DOSES.find((d) => d.id === lastUndoId) ?? null,
    [lastUndoId]
  )

  const handleSelectSlot = (slot: DayDialSlot) => {
    setActiveSlot((prev) => (prev === slot ? 'All' : slot))
  }

  const handleQuickLog = (doseId: string) => {
    setTakenMap((prev) => ({ ...prev, [doseId]: true }))
    setLastUndoId(doseId)
  }

  const handleToggleDose = (doseId: string) => {
    setTakenMap((prev) => {
      const nextTaken = !prev[doseId]
      if (nextTaken) {
        setLastUndoId(doseId)
      } else if (lastUndoId === doseId) {
        setLastUndoId(null)
      }
      return { ...prev, [doseId]: nextTaken }
    })
  }

  const handleUndoLast = () => {
    if (!lastUndoId) return
    setTakenMap((prev) => ({ ...prev, [lastUndoId]: false }))
    setLastUndoId(null)
  }

  const handleResetDemo = () => {
    setTakenMap(createInitialDemoTakenMap())
    setActiveSlot('All')
    setLastUndoId(null)
    setCoachMessages([
      {
        id: 'demo-welcome',
        sender: 'coach',
        badge: 'Local Fixture',
        text: 'Ask about timing windows, mineral spacing, or overlap in this sample stack. Responses are generated locally from demo fixtures with zero AI or database calls.',
      },
    ])
  }

  const handleCoachSubmit = (preset?: { prompt: string; answer: string; badge: string }) => {
    const text = (preset?.prompt ?? coachInput).trim()
    if (!text) return
    const reply = preset?.answer ?? resolveDemoCoachReply(text)
    const badge = preset?.badge ?? 'Local Fixture'

    setCoachMessages((prev) => {
      const seq = prev.length + 1
      return [
        ...prev,
        { id: `u-${seq}`, sender: 'user', text },
        { id: `c-${seq}`, sender: 'coach', badge, text: reply },
      ]
    })

    if (!preset) {
      setCoachInput('')
    }
  }

  return (
    <div className="min-h-screen bg-[#F6F1E5] text-[#2D4B3A] flex flex-col justify-between overflow-x-clip">
      <PublicHeader />

      <main className="flex-1">
        <PageContainer className="space-y-6">
          {/* Read-only demo banner */}
          <div
            role="region"
            aria-label="Demo mode notice"
            className="rounded-[var(--radius-card)] border border-[#445642]/30 bg-[#E4EBE0] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2D4B3A] px-2.5 py-0.5 text-[11px] font-bold text-[#F6F1E5]">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  Read-Only Interactive Demo
                </span>
                <span className="text-xs font-semibold text-[#445642]">
                  Local fixture mode · Zero database or AI calls
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#2D4B3A] leading-relaxed">
                Tap doses below to see the 24-hour Day Dial, adherence stats, and today&apos;s Consistency Heatmap cell update live in local browser state. Changes are not saved to a database.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl border border-[rgba(45, 75, 58,0.45)] bg-[#FCF9F2] hover:bg-[#EFE2D6] text-xs font-semibold text-[#2D4B3A] transition-colors"
              >
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Home</span>
              </Link>

              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl border border-[rgba(45, 75, 58,0.45)] bg-[#FCF9F2] hover:bg-[#EFE2D6] text-xs font-semibold text-[#2D4B3A] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Demo</span>
              </button>

              <form action={signInWithGoogle} className="inline-flex">
                <Button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    className="w-4 h-4 shrink-0"
                    aria-hidden="true"
                  >
                    <path
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      fill="#4285F4"
                    />
                    <path
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      fill="#34A853"
                    />
                    <path
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      fill="#EA4335"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </Button>
              </form>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#2D4B3A]">
                SuppSync Demo Workspace
              </h1>
              <p className="text-sm text-[#4A5D4D]">
                Sample athlete protocol: 8 daily supplements, 28-day consistency log, and 3 lab panels.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2D4B3A] hover:text-[#7D2A1B] transition-colors shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to landing page</span>
            </Link>
          </div>

          {/* Live Stat Tiles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatTile
              label="Today's Adherence"
              value={`${adherencePct}%`}
              sublabel={`${takenCount} of ${totalDoses} doses logged`}
              icon={<CheckCircle2 className="w-4 h-4" />}
              tone={adherencePct === 100 ? 'teal' : 'default'}
            />
            <StatTile
              label="28-Day Average"
              value={`${avg28dPct}%`}
              sublabel="Updates live with today's log"
              icon={<TrendingUp className="w-4 h-4" />}
              tone="teal"
            />
            <StatTile
              label="Lab Markers"
              value={DEMO_BIOMARKERS.length}
              sublabel="2 in range · 1 below range"
              icon={<FlaskConical className="w-4 h-4" />}
            />
            <StatTile
              label="Stack Coach"
              value="Fixture Q&A"
              sublabel="Instant offline timing checks"
              icon={<Activity className="w-4 h-4" />}
            />
          </div>

          {/* Day Dial + Today's Stack Interactive Checklist */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5">
              <DayDial
                slots={dialSlots}
                activeSlot={activeSlot}
                onSelectSlot={handleSelectSlot}
                onQuickLog={handleQuickLog}
              />
            </div>

            <div className="lg:col-span-7 space-y-6">
              <SectionCard
                title="Today's Stack"
                subtitle={
                  activeSlot === 'All'
                    ? 'Tap any supplement to log or undo in local state.'
                    : `Showing ${activeSlot} window (${visibleDoses.length} items).`
                }
                action={
                  <div className="flex flex-wrap items-center gap-2">
                    {lastUndoDose && takenMap[lastUndoDose.id] ? (
                      <button
                        type="button"
                        onClick={handleUndoLast}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#445642]/35 bg-[#E4EBE0] px-2.5 py-1 text-[11px] font-semibold text-[#445642] hover:bg-[#EFE2D6] transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>Undo {lastUndoDose.name}</span>
                      </button>
                    ) : null}
                    <span className="inline-flex items-center rounded-full bg-[#EFE2D6] border border-[#2D4B3A]/15 px-2.5 py-1 text-xs font-bold text-[#2D4B3A] tabular-nums">
                      {takenCount}/{totalDoses}
                    </span>
                  </div>
                }
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter doses by time slot">
                    <button
                      type="button"
                      onClick={() => setActiveSlot('All')}
                      aria-pressed={activeSlot === 'All'}
                      className={cn(
                        'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer',
                        activeSlot === 'All'
                          ? 'bg-[#2D4B3A] text-[#F6F1E5] border-[#2D4B3A]'
                          : 'bg-[#F6F1E5] text-[#2D4B3A] border-[#2D4B3A]/16 hover:bg-[#E4EBE0]'
                      )}
                    >
                      All ({totalDoses})
                    </button>
                    {DEMO_SLOT_ORDER.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => handleSelectSlot(slot)}
                        aria-pressed={activeSlot === slot}
                        className={cn(
                          'px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer',
                          activeSlot === slot
                            ? 'bg-[#2D4B3A] text-[#F6F1E5] border-[#2D4B3A]'
                            : 'bg-[#F6F1E5] text-[#2D4B3A] border-[#2D4B3A]/16 hover:bg-[#E4EBE0]'
                        )}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2.5">
                    {visibleDoses.map((dose) => {
                      const isTaken = Boolean(takenMap[dose.id])
                      return (
                        <button
                          key={dose.id}
                          type="button"
                          onClick={() => handleToggleDose(dose.id)}
                          aria-pressed={isTaken}
                          className={cn(
                            'w-full flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left relative overflow-hidden transition-colors cursor-pointer',
                            isTaken
                              ? 'bg-[#EFE2D6]/75 border-[#2D4B3A]/16'
                              : 'bg-[#F6F1E5] border-[#2D4B3A]/16 hover:border-[#2D4B3A]/35'
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-0 bottom-0 w-1"
                            style={{ backgroundColor: dose.colorHex }}
                          />
                          <div className="min-w-0 pl-1.5 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  'text-sm font-semibold',
                                  isTaken ? 'line-through text-[#4A5D4D]' : 'text-[#2D4B3A]'
                                )}
                              >
                                {dose.name}
                              </span>
                              <span className="rounded-full bg-[#FCF9F2] border border-[#2D4B3A]/15 px-2 py-0.5 text-[10px] font-semibold text-[#2D4B3A]">
                                {dose.dosage}
                              </span>
                              <span className="rounded-full bg-[#E4EBE0] border border-[#445642]/25 px-2 py-0.5 text-[10px] font-semibold text-[#445642]">
                                {dose.slot}
                              </span>
                            </div>
                            <p className="text-xs text-[#4A5D4D]">
                              {dose.timingLabel} · {dose.note}
                            </p>
                          </div>

                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold shrink-0 border transition-colors',
                              isTaken
                                ? 'bg-[#2D4B3A] border-[#2D4B3A] text-[#F6F1E5]'
                                : 'bg-[#FFFFFF] border-[rgba(45, 75, 58,0.45)] text-[#2D4B3A]'
                            )}
                          >
                            {isTaken ? (
                              <>
                                <Check className="w-3.5 h-3.5 stroke-[3px]" aria-hidden="true" />
                                <span>Logged</span>
                              </>
                            ) : (
                              <span>Log</span>
                            )}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </SectionCard>

              <ConsistencyHeatmap data={heatmapData} />
            </div>
          </div>

          {/* Lab Markers Section */}
          <section aria-labelledby="demo-labs-heading" className="space-y-4 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2
                  id="demo-labs-heading"
                  className="text-xl font-bold tracking-tight text-[#2D4B3A]"
                >
                  Sample Lab Markers &amp; Reference Ranges
                </h2>
                <p className="text-xs sm:text-sm text-[#4A5D4D]">
                  Switch time scales (W / M / Q / Y / ALL) on each card to inspect trend history.
                </p>
              </div>
            </div>

            <div
              role="note"
              className="p-3.5 rounded-2xl bg-[#E4EBE0] border border-[#445642]/25 flex items-start gap-2.5 text-xs text-[#2D4B3A]"
            >
              <ShieldAlert className="w-4 h-4 text-[#445642] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">
                <strong className="font-bold">Informational tracking only:</strong> Sample biomarker readings and reference ranges are fixture data for demonstration and not medical advice.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {DEMO_BIOMARKERS.map((marker) => (
                <BiomarkerCard
                  key={marker.id}
                  name={marker.name}
                  history={marker.history}
                  rangeInfo={marker.rangeInfo}
                  evaluation={marker.evaluation}
                  formattedLatestDate={marker.formattedLatestDate}
                  timeRange={timeRanges[marker.id] ?? 'Y'}
                  onTimeRangeChange={(scale) =>
                    setTimeRanges((prev) => ({ ...prev, [marker.id]: scale }))
                  }
                />
              ))}
            </div>
          </section>

          {/* Interactive Stack Coach Panel */}
          <SectionCard
            title="Interactive Stack Coach (Local Fixture Mode)"
            subtitle="Choose a preset prompt or ask about timing, zinc/magnesium spacing, creatine, vitamin D, or sleep overlap."
            icon={<Brain className="w-4 h-4 text-[#445642]" />}
            action={
              <span className="inline-flex items-center rounded-full bg-[#E4EBE0] border border-[#445642]/25 px-2.5 py-1 text-[11px] font-semibold text-[#445642]">
                Zero AI Network Calls
              </span>
            }
          >
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {DEMO_COACH_QA.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleCoachSubmit(item)}
                    className="rounded-xl border border-[#445642]/25 bg-[#E4EBE0] hover:bg-[#D5DFCE]/60 px-3 py-1.5 text-xs font-semibold text-[#2D4B3A] transition-colors cursor-pointer"
                  >
                    {item.prompt}
                  </button>
                ))}
              </div>

              <div className="rounded-2xl border border-[#2D4B3A]/14 bg-[#F6F1E5] p-4 space-y-3 max-h-72 overflow-y-auto">
                {coachMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      'p-3.5 rounded-2xl max-w-[90%] text-xs leading-relaxed',
                      msg.sender === 'user'
                        ? 'bg-[#2D4B3A] text-[#F6F1E5] ml-auto'
                        : 'bg-[#FCF9F2] border border-[#2D4B3A]/16 text-[#2D4B3A] mr-auto'
                    )}
                  >
                    <p
                      className={cn(
                        'font-bold text-[10px] uppercase tracking-wider mb-1 flex items-center gap-1',
                        msg.sender === 'user' ? 'text-[#D5DFCE]' : 'text-[#4A5D4D]'
                      )}
                    >
                      {msg.sender === 'coach' && (
                        <Sparkles className="w-3 h-3 text-[#445642]" aria-hidden="true" />
                      )}
                      <span>{msg.sender === 'user' ? 'You' : 'Stack Coach'}</span>
                      {msg.badge ? <span>· {msg.badge}</span> : null}
                    </p>
                    <p>{msg.text}</p>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  handleCoachSubmit()
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <label htmlFor="demo-coach-input" className="sr-only">
                  Ask demo Stack Coach a question
                </label>
                <input
                  id="demo-coach-input"
                  name="demoCoachQuestion"
                  type="text"
                  value={coachInput}
                  onChange={(e) => setCoachInput(e.target.value)}
                  placeholder="Ask about Zinc & Magnesium, Vitamin D3, Creatine, or Evening stack..."
                  className="flex-1 min-w-0 h-11 rounded-xl border border-[rgba(45, 75, 58,0.55)] bg-[#FFFFFF] px-3.5 text-xs text-[#2D4B3A] placeholder:text-[#4A5D4D] focus:outline-none focus:border-[#9A3422]"
                />
                <Button
                  type="submit"
                  disabled={!coachInput.trim()}
                  className="h-11 px-5 rounded-xl bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ask Fixture Coach</span>
                </Button>
              </form>
            </div>
          </SectionCard>
        </PageContainer>
      </main>

      <Footer />
    </div>
  )
}
