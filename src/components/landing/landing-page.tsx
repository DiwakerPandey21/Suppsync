'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Brain,
  CalendarClock,
  FlaskConical,
  Heart,
  Minus,
  Moon,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react'
import { signInWithGoogle } from '@/app/login/actions'
import { DayDial, type DayDialSlot } from '@/components/day-dial/day-dial'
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
import { Footer } from '@/components/layout/footer'
import { PublicHeader } from '@/components/layout/public-header'
import { Button } from '@/components/ui/button'
import {
  DEMO_BIOMARKERS,
  DEMO_COACH_QA,
  DEMO_DOSES,
  DEMO_SLOT_WINDOWS,
  buildDemoDayDialSlots,
  createInitialDemoTakenMap,
} from '@/lib/demo-fixtures'
import { cn } from '@/lib/utils'

interface LandingCoachMessage {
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

export function LandingPage() {
  const { toast, showToast, dismissToast } = useHavenShell()
  const [takenMap, setTakenMap] = React.useState<Record<string, boolean>>(() =>
    createInitialDemoTakenMap()
  )
  const [activeSlot, setActiveSlot] = React.useState<DayDialSlot | 'All'>('All')
  const [energy, setEnergy] = React.useState(7)
  const [selectedPromptId, setSelectedPromptId] = React.useState<string>(
    DEMO_COACH_QA[0].id
  )
  const [coachMessages, setCoachMessages] = React.useState<LandingCoachMessage[]>(() => [
    {
      id: 'welcome',
      sender: 'coach',
      badge: 'Sample preview',
      text: 'Select a sample question below to see how Stack Coach checks timing windows, mineral spacing, and overlap.',
    },
    {
      id: 'init-user',
      sender: 'user',
      text: DEMO_COACH_QA[0].prompt,
    },
    {
      id: 'init-coach',
      sender: 'coach',
      badge: DEMO_COACH_QA[0].badge,
      text: DEMO_COACH_QA[0].answer,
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

  const adherencePct = Math.round((takenCount / DEMO_DOSES.length) * 100)

  const filteredScheduleDoses = React.useMemo(
    () =>
      activeSlot === 'All'
        ? DEMO_DOSES
        : DEMO_DOSES.filter((d) => d.slot === activeSlot),
    [activeSlot]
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

  const handleResetSample = () => {
    setTakenMap(createInitialDemoTakenMap())
    setActiveSlot('All')
    showToast('Sample stack reset')
  }

  const handleSelectCoachPrompt = (item: (typeof DEMO_COACH_QA)[number]) => {
    setSelectedPromptId(item.id)
    setCoachMessages([
      {
        id: 'welcome',
        sender: 'coach',
        badge: 'Sample preview',
        text: 'Select a sample question below to see how Stack Coach checks timing windows, mineral spacing, and overlap.',
      },
      {
        id: `q-${item.id}`,
        sender: 'user',
        text: item.prompt,
      },
      {
        id: `a-${item.id}`,
        sender: 'coach',
        badge: item.badge,
        text: item.answer,
      },
    ])
  }

  return (
    <HavenShell
      roomImage="/haven/room.webp"
      toast={toast}
      onDismissToast={dismissToast}
    >
      <div className="w-full min-w-0 flex flex-col gap-5">
        <PublicHeader />

        {/* Above-the-Fold Hero Haven Window */}
        <Window>
          <div className="hv-grid items-stretch">
            {/* Left column: Value prop + Haven interactive controls */}
            <div className="hv-col">
              <Card index={0} className="flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <span className="hv-chip text-[#8ef0d6]">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Supplement &amp; biomarker tracker</span>
                  </span>

                  <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-tight text-white leading-[1.15]">
                    Track daily supplements, dosing schedules, and lab markers in one place.
                  </h1>

                  <p className="text-sm text-white/82 leading-relaxed max-w-xl">
                    Organize morning, afternoon, evening, and night doses, follow 28-day consistency, record bloodwork reference ranges, and export your history anytime.
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <Link
                      href="/demo"
                      className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-full bg-white hover:bg-[#e3fbb0] text-[#1b1d19] text-sm font-semibold transition-colors shadow-xs"
                    >
                      <span>Try the demo</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>

                    <form action={signInWithGoogle} className="inline-flex">
                      <Button
                        type="submit"
                        variant="outline"
                        size="lg"
                        className="w-full sm:w-auto h-11 px-5 rounded-full cursor-pointer"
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

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-white/80">
                    <Link
                      href="/login"
                      className="font-semibold text-[#7ee8d0] hover:text-[#e3fbb0] underline underline-offset-4 transition-colors"
                    >
                      Sign in with email code
                    </Link>
                    <span>No account required for demo</span>
                    <span>CSV export built in</span>
                  </div>
                </div>
              </Card>

              <div className="hv-split">
                <div className="hv-col">
                  <ScenePill
                    icon={<Sun className="w-5 h-5" aria-hidden="true" />}
                    title="Morning stack"
                    subtitle="Sample routine"
                    playLabel="Open interactive demo"
                    href="/demo"
                  />
                  <Card index={3} className="flex flex-col justify-between gap-4 min-h-[164px]">
                    <div>
                      <div className="hv-title">Magnesium glycinate</div>
                      <div className="hv-label">300 mg · 7:30 PM with dinner</div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-white/82">
                        {magnesiumTaken ? 'Taken today' : 'Due this evening'}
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
                    <div className="space-y-3">
                      <div>
                        <div className="hv-title">Omega-3 EPA/DHA</div>
                        <div className="hv-label">1000 mg · Morning meal</div>
                      </div>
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

            {/* Right column: Day Dial + Stack Coach preview */}
            <div className="hv-col">
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-xs font-medium text-white/85 tabular-nums">
                  Interactive sample stack ({takenCount}/{DEMO_DOSES.length} · {adherencePct}%)
                </span>
                <button
                  type="button"
                  onClick={handleResetSample}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/22 bg-white/10 hover:bg-white/18 px-3 py-1 text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>

              <DayDial
                slots={dialSlots}
                activeSlot={activeSlot}
                onSelectSlot={handleSelectSlot}
                onQuickLog={handleQuickLog}
              />

              <Card index={5} className="flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="hv-chip text-[#8ef0d6]">Stack coach</span>
                  <Link
                    href="/disclaimer"
                    className="text-xs font-medium text-[#7ee8d0] hover:text-[#e3fbb0] underline underline-offset-2"
                  >
                    Medical disclaimer
                  </Link>
                </div>
                <div>
                  <div className="hv-title text-lg">Ask about timing &amp; overlap</div>
                  <div className="hv-label">
                    Informational tracking help, not medical advice.
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </Window>

        {/* Below-the-Fold Product Sections in Strong Glass */}
        <Window strong className="space-y-10 py-6 sm:py-8">
          {/* Section 1: Daily Schedule & Time Slots */}
          <section aria-labelledby="landing-schedule-heading" className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7ee8d0]">
                  <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Daily schedule &amp; time slots</span>
                </span>
                <h2
                  id="landing-schedule-heading"
                  className="text-2xl sm:text-[26px] font-bold tracking-tight text-white"
                >
                  Structure every dose around real timing windows
                </h2>
                <p className="text-sm text-white/82 max-w-2xl">
                  Group supplements into four daily windows so fat-soluble vitamins, training compounds, and evening minerals stay separated cleanly.
                </p>
              </div>
              <Link
                href="/demo"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7ee8d0] hover:text-[#e3fbb0] transition-colors shrink-0"
              >
                <span>Open full interactive demo</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="flex justify-center">
              <PillTabs
                label="Filter sample schedule by time of day"
                items={SLOT_TABS}
                value={activeSlot}
                onChange={(id) => setActiveSlot(id as DayDialSlot | 'All')}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {dialSlots.map((slotSummary) => {
                const meta = DEMO_SLOT_WINDOWS[slotSummary.slot]
                const isActive = activeSlot === slotSummary.slot
                return (
                  <button
                    key={slotSummary.slot}
                    type="button"
                    onClick={() => handleSelectSlot(slotSummary.slot)}
                    aria-pressed={isActive}
                    className={cn(
                      'rounded-[24px] border p-4 text-left transition-colors cursor-pointer',
                      isActive
                        ? 'bg-white text-[#1b1d19] border-white'
                        : 'bg-white/[0.075] border-white/14 text-white hover:bg-white/12'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold">
                        <span
                          aria-hidden="true"
                          className="size-2.5 rounded-full"
                          style={{ backgroundColor: meta.accentHex }}
                        />
                        {slotSummary.slot}
                      </span>
                      <span
                        className={cn(
                          'text-xs font-bold tabular-nums',
                          isActive ? 'text-[#1d3a35]' : 'text-[#7ee8d0]'
                        )}
                      >
                        {slotSummary.taken}/{slotSummary.total}
                      </span>
                    </div>
                    <p
                      className={cn(
                        'text-xs mt-1.5 leading-relaxed',
                        isActive ? 'text-[#1b1d19]/80' : 'text-white/80'
                      )}
                    >
                      {meta.windowLabel} · {meta.summary}
                    </p>
                  </button>
                )
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredScheduleDoses.map((dose) => {
                const isTaken = Boolean(takenMap[dose.id])
                return (
                  <div
                    key={dose.id}
                    className="flex items-center justify-between gap-3 rounded-[24px] border border-white/14 bg-white/[0.075] px-4 py-3.5"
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
                            isTaken ? 'line-through text-white/65' : 'text-white'
                          )}
                        >
                          {dose.name}
                        </span>
                        <span className="rounded-full bg-white/10 border border-white/16 px-2.5 py-0.5 text-[11px] font-medium text-white/90">
                          {dose.dosage}
                        </span>
                      </div>
                      <p className="text-xs text-white/80 pl-4">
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
          </section>

          {/* Section 2: Lab Markers & Reference Ranges */}
          <section
            aria-labelledby="landing-labs-heading"
            className="space-y-5 pt-8 border-t border-white/14"
          >
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7ee8d0]">
                <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lab markers &amp; reference ranges</span>
              </span>
              <h2
                id="landing-labs-heading"
                className="text-2xl sm:text-[26px] font-bold tracking-tight text-white"
              >
                Visualize bloodwork trends alongside reference bounds
              </h2>
              <p className="text-sm text-white/82 max-w-2xl">
                Compare follow-up draws against baseline labs, keep your printed lab report bounds editable, and spot out-of-range markers clearly.
              </p>
            </div>

            <div
              role="note"
              className="p-4 rounded-[24px] bg-white/[0.075] border border-white/16 flex items-start gap-3 text-xs text-white/85"
            >
              <ShieldAlert className="w-4 h-4 text-[#e3fbb0] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">
                <strong className="font-semibold text-white">Informational tracking only:</strong> Sample reference ranges shown below are for personal recordkeeping demonstration and are not medical advice or diagnosis.{' '}
                <Link href="/disclaimer" className="font-semibold text-[#7ee8d0] hover:text-[#e3fbb0] underline underline-offset-2">
                  Read medical disclaimer
                </Link>
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {DEMO_BIOMARKERS.map((marker, idx) => {
                const latest = marker.history[0]
                const prev = marker.history[1]
                const latestVal = latest?.value ?? 0
                const prevVal = prev?.value
                const pctChange =
                  prevVal && prevVal !== 0
                    ? Math.round(((latestVal - prevVal) / prevVal) * 100)
                    : null
                const min = marker.rangeInfo.min ?? 0
                const max = marker.rangeInfo.max ?? 100
                const span = Math.max(1, max - min)
                const scaleMin = Math.max(0, min - span * 0.4)
                const scaleMax = max + span * 0.4
                const totalSpan = Math.max(1, scaleMax - scaleMin)
                const zoneLeft = Math.max(0, Math.min(100, ((min - scaleMin) / totalSpan) * 100))
                const zoneWidth = Math.max(8, Math.min(100 - zoneLeft, ((max - min) / totalSpan) * 100))
                const dotPos = Math.max(4, Math.min(96, ((latestVal - scaleMin) / totalSpan) * 100))
                const isWarning = marker.evaluation.tone === 'warning'

                return (
                  <Card key={marker.id} index={idx} className="flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-base font-semibold text-white truncate">
                            {marker.name}
                          </h3>
                          <p className="text-xs text-white/80 mt-0.5">
                            Latest draw: {marker.formattedLatestDate}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xl font-bold text-white tabular-nums">
                            {latestVal}{' '}
                            <span className="text-xs font-medium text-white/80">
                              {marker.rangeInfo.unit}
                            </span>
                          </div>
                          {pctChange !== null ? (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#7ee8d0]">
                              {pctChange === 0 ? (
                                <Minus className="w-3 h-3" aria-hidden="true" />
                              ) : pctChange > 0 ? (
                                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                              ) : (
                                <ArrowDownRight className="w-3 h-3" aria-hidden="true" />
                              )}
                              {pctChange > 0 ? '+' : ''}
                              {pctChange}% vs previous
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="space-y-1.5 rounded-2xl border border-white/14 bg-white/[0.05] p-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-white/80">Reference range</span>
                          <span className="font-mono font-semibold text-white">
                            {marker.rangeInfo.range} {marker.rangeInfo.unit}
                          </span>
                        </div>
                        <div className="relative h-2.5 w-full rounded-full bg-white/12">
                          <div
                            className="absolute top-0 bottom-0 rounded-full bg-[#3cc4b4]/45 border border-[#7ee8d0]/60"
                            style={{ left: `${zoneLeft}%`, width: `${zoneWidth}%` }}
                          />
                          <div
                            className={cn(
                              'absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-3.5 rounded-full border-2 border-[#1b1d19]',
                              isWarning ? 'bg-[#ffd0ca]' : 'bg-[#e3fbb0]'
                            )}
                            style={{ left: `${dotPos}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[11px] text-white/75 font-mono">
                          <span>Min {min}</span>
                          <span>Max {max}</span>
                        </div>
                      </div>

                      {isWarning ? (
                        <div className="flex items-start gap-2 rounded-2xl border border-[#ffd0ca]/35 bg-[#e56b5e]/18 px-3 py-2 text-xs text-[#ffd0ca]">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>Outside the reference range. Discuss it with a doctor.</span>
                        </div>
                      ) : (
                        <p className="text-xs text-white/80 leading-relaxed">
                          {marker.rangeInfo.desc}
                        </p>
                      )}
                    </div>
                  </Card>
                )
              })}
            </div>
          </section>

          {/* Section 3: Stack Coach & Interaction Checks */}
          <section
            aria-labelledby="landing-coach-heading"
            className="space-y-5 pt-8 border-t border-white/14"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7ee8d0]">
                  <Brain className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Stack coach &amp; interaction checks</span>
                </span>
                <h2
                  id="landing-coach-heading"
                  className="text-2xl sm:text-[26px] font-bold tracking-tight text-white"
                >
                  Review timing, spacing, and ingredient overlap
                </h2>
                <p className="text-sm text-white/82 max-w-2xl">
                  Click a sample question below to inspect instant fixture guidance — zero network or AI calls are sent from this page.
                </p>
              </div>
              <Link
                href="/disclaimer"
                className="text-xs font-semibold text-[#7ee8d0] hover:text-[#e3fbb0] underline underline-offset-2 shrink-0"
              >
                Medical disclaimer
              </Link>
            </div>

            <Card className="p-0 overflow-hidden">
              <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/14 bg-white/[0.04]">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10 border border-white/16 text-[#7ee8d0]">
                    <Brain className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-white">Stack Coach Preview</h3>
                    <p className="text-xs text-white/80">
                      Sample context: {DEMO_DOSES.length} scheduled supplements · local fixture responses
                    </p>
                  </div>
                </div>
                <span className="hv-chip text-[#8ef0d6] shrink-0">Offline demo</span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12">
                <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-white/14 p-5 space-y-2.5">
                  <p className="text-xs font-semibold text-white/80">Sample questions</p>
                  <div className="space-y-2">
                    {DEMO_COACH_QA.map((item) => {
                      const isSelected = selectedPromptId === item.id
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectCoachPrompt(item)}
                          aria-pressed={isSelected}
                          className={cn(
                            'w-full rounded-2xl border p-3 text-left transition-colors cursor-pointer space-y-1',
                            isSelected
                              ? 'bg-white text-[#1b1d19] border-white'
                              : 'bg-white/[0.06] border-white/14 text-white hover:bg-white/12'
                          )}
                        >
                          <span
                            className={cn(
                              'inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                              isSelected
                                ? 'bg-[#1d3a35]/12 text-[#1d3a35]'
                                : 'bg-white/10 text-[#7ee8d0]'
                            )}
                          >
                            {item.badge}
                          </span>
                          <p className="text-xs font-semibold leading-snug">{item.prompt}</p>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="lg:col-span-7 p-5 space-y-3">
                  {coachMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className={cn(
                        'p-3.5 rounded-2xl max-w-[92%] text-xs leading-relaxed',
                        msg.sender === 'user'
                          ? 'bg-white text-[#1b1d19] ml-auto font-medium'
                          : 'bg-white/[0.08] border border-white/14 text-white mr-auto'
                      )}
                    >
                      <p
                        className={cn(
                          'font-semibold text-[11px] mb-1 flex items-center gap-1.5',
                          msg.sender === 'user' ? 'text-[#1d3a35]' : 'text-[#7ee8d0]'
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
              </div>
            </Card>
          </section>

          {/* Bottom CTA */}
          <section className="pt-2">
            <div className="rounded-[28px] bg-[image:var(--hv-grad)] text-[#1d3a35] p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-1.5 max-w-xl">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                  Explore the full interactive workspace without creating an account
                </h2>
                <p className="text-sm text-[#1d3a35]/85 leading-relaxed">
                  Test the 24-hour Day Dial, 28-day Consistency Heatmap, Lab Marker bounds, and Stack Coach in a local read-only demo.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Link
                  href="/demo"
                  className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full bg-[#1b1d19] hover:bg-[#2c2f29] text-white text-sm font-semibold transition-colors"
                >
                  <span>Open /demo</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center h-11 px-5 rounded-full border border-[#1d3a35]/35 bg-white/65 hover:bg-white text-[#1d3a35] text-sm font-semibold transition-colors"
                >
                  Create account
                </Link>
              </div>
            </div>
          </section>
        </Window>

        <Footer />
      </div>
    </HavenShell>
  )
}
