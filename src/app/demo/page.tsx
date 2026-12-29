'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  Brain,
  CheckCircle2,
  FlaskConical,
  Heart,
  Home,
  Moon,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  TrendingUp,
} from 'lucide-react'
import { signInWithGoogle } from '@/app/login/actions'
import { ConsistencyHeatmap } from '@/components/dashboard/consistency-heatmap'
import { DayDial, type DayDialSlot } from '@/components/day-dial/day-dial'
import { BiomarkerCard } from '@/components/labs/biomarker-card'
import {
  Card,
  GradientTile,
  PillSlider,
  PillTabs,
  ScenePill,
  Toggle,
  Window,
  type Item,
} from '@/components/haven/haven-controls'
import { HavenShell } from '@/components/haven/haven-shell'
import { useHavenShell } from '@/components/haven/haven-shell-context'
import { useTheme } from '@/components/haven/theme-context'
import type { ThemeMode } from '@/lib/theme'
import { Footer } from '@/components/layout/footer'
import { PublicHeader } from '@/components/layout/public-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { StatTile } from '@/components/ui/stat-tile'
import {
  DEMO_BIOMARKERS,
  DEMO_COACH_QA,
  DEMO_DOSES,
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

const SLOT_TABS: Item[] = [
  { id: 'All', label: 'All day', icon: <Heart className="w-4 h-4" aria-hidden="true" /> },
  { id: 'Morning', label: 'Morning', icon: <Sun className="w-4 h-4" aria-hidden="true" /> },
  { id: 'Afternoon', label: 'Afternoon', icon: <Sunrise className="w-4 h-4" aria-hidden="true" /> },
  { id: 'Evening', label: 'Evening', icon: <Sunset className="w-4 h-4" aria-hidden="true" /> },
  { id: 'Night', label: 'Night', icon: <Moon className="w-4 h-4" aria-hidden="true" /> },
]

export default function DemoPage() {
  const { toast, showToast, dismissToast } = useHavenShell()
  const { mode, setMode } = useTheme()
  const [takenMap, setTakenMap] = React.useState<Record<string, boolean>>(() =>
    createInitialDemoTakenMap()
  )
  const activeSlot = mode as DayDialSlot | 'All'
  const setActiveSlot = React.useCallback(
    (next: DayDialSlot | 'All' | ((prev: DayDialSlot | 'All') => DayDialSlot | 'All')) => {
      const resolved = typeof next === 'function' ? next(mode as DayDialSlot | 'All') : next
      setMode(resolved as ThemeMode)
    },
    [mode, setMode]
  )
  const [energy, setEnergy] = React.useState(8)
  const [focus, setFocus] = React.useState(7)
  const [timeRanges, setTimeRanges] = React.useState<
    Record<string, 'W' | 'M' | 'Q' | 'Y' | 'ALL'>
  >({})
  const [coachInput, setCoachInput] = React.useState('')
  const [coachMessages, setCoachMessages] = React.useState<DemoCoachMessage[]>(() => [
    {
      id: 'demo-welcome',
      sender: 'coach',
      badge: 'Local fixture',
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

  const nextPendingDose = React.useMemo(
    () => visibleDoses.find((d) => !takenMap[d.id]) ?? DEMO_DOSES.find((d) => !takenMap[d.id]) ?? null,
    [takenMap, visibleDoses]
  )

  const omegaTaken = Boolean(takenMap['demo-omega-3'])
  const magnesiumTaken = Boolean(takenMap['demo-magnesium'])

  const handleToggleDose = (doseId: string, nextValue?: boolean) => {
    const dose = DEMO_DOSES.find((d) => d.id === doseId)
    const prevValue = Boolean(takenMap[doseId])
    const resolved = nextValue !== undefined ? nextValue : !prevValue
    setTakenMap((prev) => ({ ...prev, [doseId]: resolved }))

    if (dose) {
      showToast(
        resolved ? `${dose.name} logged` : `${dose.name} unmarked`,
        {
          label: 'Undo',
          onUndo: () => {
            setTakenMap((prev) => ({ ...prev, [doseId]: prevValue }))
          },
        }
      )
    }
  }

  const handleQuickLog = (doseId: string) => {
    handleToggleDose(doseId, true)
  }

  const handleSelectSlot = (slot: DayDialSlot) => {
    setActiveSlot((prev) => (prev === slot ? 'All' : slot))
  }

  const handleResetDemo = () => {
    setTakenMap(createInitialDemoTakenMap())
    setActiveSlot('All')
    setEnergy(8)
    setFocus(7)
    setCoachMessages([
      {
        id: 'demo-welcome',
        sender: 'coach',
        badge: 'Local fixture',
        text: 'Ask about timing windows, mineral spacing, or overlap in this sample stack. Responses are generated locally from demo fixtures with zero AI or database calls.',
      },
    ])
    showToast('Demo state reset')
  }

  const handleCoachSubmit = (preset?: { prompt: string; answer: string; badge: string }) => {
    const text = (preset?.prompt ?? coachInput).trim()
    if (!text) return
    const reply = preset?.answer ?? resolveDemoCoachReply(text)
    const badge = preset?.badge ?? 'Local fixture'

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
    <HavenShell
      includesThemeTabs
      toast={toast}
      onDismissToast={dismissToast}
    >
      <div className="w-full min-w-0 flex flex-col gap-5">
        <PublicHeader />

        <div className="flex justify-center">
          <PillTabs
            label="Time of day"
            items={SLOT_TABS}
            value={activeSlot}
            onChange={(id) => setActiveSlot(id as DayDialSlot | 'All')}
          />
        </div>

        {/* Main Haven Glass Workspace Window */}
        <Window className="space-y-5">
          {/* Read-only demo notice */}
          <div
            role="region"
            aria-label="Demo mode notice"
            className="rounded-[24px] border border-[var(--hv-line)] bg-[var(--hv-card)] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="hv-chip text-[var(--hv-accent-warm)]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Read-only interactive demo</span>
                </span>
                <span className="text-xs font-medium text-[var(--hv-mute)]">
                  Local fixture mode · Zero database or AI calls
                </span>
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--hv-text)] pt-1">
                SuppSync Demo Workspace
              </h1>
              <p className="text-xs text-[var(--hv-mute)] leading-relaxed">
                Tap doses below to see the 24-hour Day Dial, adherence stats, and today&apos;s consistency heatmap update live in local state.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                href="/"
                className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-full border border-[var(--hv-pill-border)] bg-[var(--hv-pill-bg)] hover:bg-[var(--hv-card-hover)] text-xs font-semibold text-[var(--hv-text)] transition-colors"
              >
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Home</span>
              </Link>

              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-full border border-[var(--hv-pill-border)] bg-[var(--hv-pill-bg)] hover:bg-[var(--hv-card-hover)] text-xs font-semibold text-[var(--hv-text)] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Demo</span>
              </button>

              <form action={signInWithGoogle} className="inline-flex">
                <Button
                  type="submit"
                  size="default"
                  className="h-10 px-4 rounded-full text-xs font-semibold cursor-pointer"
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

          {/* Reference Haven Grid */}
          <div className="hv-grid">
            <div className="hv-col">
              <Card index={0} className="min-h-[190px] flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="hv-chip text-[var(--hv-accent-ink)]">Next dose</span>
                  {nextPendingDose ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleQuickLog(nextPendingDose.id)}
                      className="cursor-pointer"
                    >
                      Log dose
                    </Button>
                  ) : (
                    <span className="text-xs font-semibold text-[var(--hv-accent-warm)]">All caught up</span>
                  )}
                </div>
                <div>
                  <div className="hv-title text-2xl">
                    {nextPendingDose ? nextPendingDose.name : 'All sample doses logged'}
                  </div>
                  <div className="hv-label">
                    {nextPendingDose
                      ? `${nextPendingDose.dosage} · ${nextPendingDose.timingLabel}`
                      : 'Tap any toggle below to test undo or reset the sample stack.'}
                  </div>
                </div>
              </Card>

              <div className="hv-split">
                <div className="hv-col">
                  <ScenePill
                    icon={<Sun className="w-5 h-5" aria-hidden="true" />}
                    title="Morning stack"
                    subtitle="Routine preview"
                    playLabel="Log next morning dose"
                    onPlay={() => {
                      if (nextPendingDose) handleQuickLog(nextPendingDose.id)
                      else showToast('All sample doses already logged')
                    }}
                  />
                  <Card index={3} className="min-h-[178px] flex flex-col justify-between gap-4">
                    <div>
                      <div className="hv-title">Magnesium glycinate</div>
                      <div className="hv-label">300 mg · 7:30 PM with dinner</div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-[var(--hv-mute)] font-medium">
                        {magnesiumTaken ? 'Logged' : 'Due'}
                      </span>
                      <Toggle
                        label="Magnesium glycinate taken"
                        checked={magnesiumTaken}
                        onChange={(v) => handleToggleDose('demo-magnesium', v)}
                      />
                    </div>
                  </Card>
                </div>

                <div className="hv-col">
                  <GradientTile on={omegaTaken} index={4}>
                    <div className="hv-row">
                      <span className="hv-chip">Omega-3</span>
                      <span className="text-sm font-semibold">
                        {omegaTaken ? 'Taken' : 'Due'}
                      </span>
                    </div>
                    <div>
                      <div className="hv-title">Omega-3 EPA/DHA</div>
                      <div className="hv-label mb-3">1000 mg · Morning meal</div>
                      <Toggle
                        label="Omega-3 taken"
                        checked={omegaTaken}
                        onChange={(v) => handleToggleDose('demo-omega-3', v)}
                      />
                    </div>
                  </GradientTile>
                  <PillSlider name="Energy" value={energy} onChange={setEnergy} />
                </div>
              </div>
            </div>

            <div className="hv-col">
              <DayDial
                slots={dialSlots}
                activeSlot={activeSlot}
                onSelectSlot={handleSelectSlot}
                onQuickLog={handleQuickLog}
              />

              <PillSlider name="Focus" value={focus} onChange={setFocus} />

              <div className="grid grid-cols-2 gap-3">
                <StatTile
                  label="Today's adherence"
                  value={`${adherencePct}%`}
                  sublabel={`${takenCount} of ${totalDoses} doses logged`}
                  icon={<CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
                  tone={adherencePct === 100 ? 'teal' : 'default'}
                />
                <StatTile
                  label="28-day average"
                  value={`${avg28dPct}%`}
                  sublabel="Updates live with today"
                  icon={<TrendingUp className="w-4 h-4" aria-hidden="true" />}
                  tone="teal"
                />
              </div>
            </div>
          </div>
        </Window>

        {/* Strong Glass Data Window: Checklist, Heatmap, Lab Markers, Stack Coach */}
        <Window strong className="space-y-8 py-6 sm:py-8">
          {/* Full Interactive Checklist + Heatmap */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <Card className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[var(--hv-text)]">Today&apos;s Stack</h2>
                  <p className="text-xs text-[var(--hv-mute)]">
                    {activeSlot === 'All'
                      ? 'Tap any supplement toggle to log or undo in local state.'
                      : `Showing ${activeSlot} window (${visibleDoses.length} items).`}
                  </p>
                </div>
                <span className="hv-chip tabular-nums">
                  {takenCount}/{totalDoses}
                </span>
              </div>

              <div className="space-y-2.5">
                {visibleDoses.map((dose) => {
                  const isTaken = Boolean(takenMap[dose.id])
                  return (
                    <div
                      key={dose.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--hv-line)] bg-[var(--hv-card)] px-4 py-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="size-2 rounded-full shrink-0"
                            style={{ backgroundColor: dose.colorHex }}
                          />
                          <span
                            className={cn(
                              'text-sm font-semibold',
                              isTaken ? 'line-through text-[var(--hv-mute)]' : 'text-[var(--hv-text)]'
                            )}
                          >
                            {dose.name}
                          </span>
                          <span className="rounded-full bg-[var(--hv-pill-bg)] border border-[var(--hv-pill-border)] px-2 py-0.5 text-[11px] font-medium text-[var(--hv-text)]">
                            {dose.dosage}
                          </span>
                          <span className="rounded-full bg-[var(--hv-badge-bg)] border border-[var(--hv-badge-border)] px-2 py-0.5 text-[11px] font-medium text-[var(--hv-accent-ink)]">
                            {dose.slot}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--hv-mute)] pl-4">
                          {dose.timingLabel} · {dose.note}
                        </p>
                      </div>

                      <Toggle
                        label={`Toggle ${dose.name}`}
                        checked={isTaken}
                        onChange={(v) => handleToggleDose(dose.id, v)}
                      />
                    </div>
                  )
                })}
              </div>
            </Card>

            <div className="lg:col-span-5">
              <ConsistencyHeatmap data={heatmapData} />
            </div>
          </div>

          {/* Sample Lab Markers */}
          <section aria-labelledby="demo-labs-heading" className="space-y-4 pt-6 border-t border-[var(--hv-line)]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2
                  id="demo-labs-heading"
                  className="font-display text-xl font-bold tracking-tight text-[var(--hv-text)] flex items-center gap-2"
                >
                  <FlaskConical className="w-5 h-5 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                  <span>Sample Lab Markers &amp; Reference Ranges</span>
                </h2>
                <p className="text-xs sm:text-sm text-[var(--hv-mute)]">
                  Switch time scales (W / M / Q / Y / ALL) on each card to inspect trend history.
                </p>
              </div>
              <Link
                href="/disclaimer"
                className="text-xs font-semibold text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] underline underline-offset-2 shrink-0"
              >
                Medical disclaimer
              </Link>
            </div>

            <div
              role="note"
              className="p-3.5 rounded-2xl bg-[var(--hv-card)] border border-[var(--hv-line)] flex items-start gap-2.5 text-xs text-[var(--hv-mute)]"
            >
              <ShieldAlert className="w-4 h-4 text-[var(--hv-accent-warm)] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">
                <strong className="font-semibold text-[var(--hv-text)]">Informational tracking only:</strong> Sample biomarker readings and reference ranges are fixture data for demonstration and not medical advice.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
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

          {/* Interactive Stack Coach */}
          <Card className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-9 items-center justify-center rounded-full bg-[var(--hv-badge-bg)] border border-[var(--hv-badge-border)] text-[var(--hv-accent-ink)]">
                  <Brain className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display text-base font-semibold text-[var(--hv-text)]">
                    Interactive Stack Coach (Local Fixture Mode)
                  </h2>
                  <p className="text-xs text-[var(--hv-mute)]">
                    Choose a preset prompt or ask about timing, zinc/magnesium spacing, creatine, or sleep overlap.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Link
                  href="/disclaimer"
                  className="text-xs font-semibold text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] underline underline-offset-2"
                >
                  Medical disclaimer
                </Link>
                <span className="hv-chip text-[var(--hv-accent-ink)]">Zero AI network calls</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {DEMO_COACH_QA.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleCoachSubmit(item)}
                  className="rounded-full border border-[var(--hv-pill-border)] bg-[var(--hv-pill-bg)] hover:bg-[var(--hv-card-hover)] px-3.5 py-1.5 text-xs font-semibold text-[var(--hv-text)] transition-colors cursor-pointer"
                >
                  {item.prompt}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-[var(--hv-line)] bg-[var(--hv-card)] p-4 space-y-3 max-h-72 overflow-y-auto">
              {coachMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    'p-3.5 rounded-2xl max-w-[90%] text-xs leading-relaxed',
                    msg.sender === 'user'
                      ? 'bg-[var(--hv-btn-bg)] text-[var(--hv-btn-ink)] ml-auto font-medium'
                      : 'bg-[var(--hv-pill-bg)] border border-[var(--hv-line)] text-[var(--hv-text)] mr-auto'
                  )}
                >
                  <p
                    className={cn(
                      'font-semibold text-[11px] mb-1 flex items-center gap-1',
                      msg.sender === 'user' ? 'opacity-85' : 'text-[var(--hv-accent-ink)]'
                    )}
                  >
                    {msg.sender === 'coach' && (
                      <Sparkles className="w-3 h-3" aria-hidden="true" />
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
              <Input
                id="demo-coach-input"
                name="demoCoachQuestion"
                type="text"
                value={coachInput}
                onChange={(e) => setCoachInput(e.target.value)}
                placeholder="Ask about Zinc & Magnesium, Vitamin D3, Creatine, or Evening stack..."
                className="flex-1 min-w-0 h-11"
              />
              <Button
                type="submit"
                disabled={!coachInput.trim()}
                className="h-11 px-5 text-xs font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ask Fixture Coach</span>
              </Button>
            </form>

            <div className="pt-2 flex justify-end">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back to landing page</span>
              </Link>
            </div>
          </Card>
        </Window>

        <Footer />
      </div>
    </HavenShell>
  )
}
