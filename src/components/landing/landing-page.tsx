'use client'

import * as React from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  Brain,
  CalendarClock,
  Check,
  Clock,
  FlaskConical,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { signInWithGoogle } from '@/app/login/actions'
import {
  DayDial,
  type DayDialSlot,
} from '@/components/day-dial/day-dial'
import { BiomarkerCard } from '@/components/labs/biomarker-card'
import { Footer } from '@/components/layout/footer'
import { PublicHeader } from '@/components/layout/public-header'
import { Button } from '@/components/ui/button'
import { SectionCard } from '@/components/ui/section-card'
import {
  DEMO_BIOMARKERS,
  DEMO_COACH_QA,
  DEMO_DOSES,
  DEMO_SLOT_ORDER,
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

export function LandingPage() {
  const [takenMap, setTakenMap] = React.useState<Record<string, boolean>>(() =>
    createInitialDemoTakenMap()
  )
  const [activeSlot, setActiveSlot] = React.useState<DayDialSlot | 'All'>('All')
  const [timeRanges, setTimeRanges] = React.useState<
    Record<string, 'W' | 'M' | 'Q' | 'Y' | 'ALL'>
  >({})
  const [selectedPromptId, setSelectedPromptId] = React.useState<string>(
    DEMO_COACH_QA[0].id
  )
  const [coachMessages, setCoachMessages] = React.useState<LandingCoachMessage[]>(() => [
    {
      id: 'welcome',
      sender: 'coach',
      badge: 'Fixture Preview',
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

  const handleSelectSlot = (slot: DayDialSlot) => {
    setActiveSlot((prev) => (prev === slot ? 'All' : slot))
  }

  const handleQuickLog = (doseId: string) => {
    setTakenMap((prev) => ({ ...prev, [doseId]: true }))
  }

  const handleToggleDose = (doseId: string) => {
    setTakenMap((prev) => ({ ...prev, [doseId]: !prev[doseId] }))
  }

  const handleResetSample = () => {
    setTakenMap(createInitialDemoTakenMap())
    setActiveSlot('All')
  }

  const handleSelectCoachPrompt = (item: (typeof DEMO_COACH_QA)[number]) => {
    setSelectedPromptId(item.id)
    setCoachMessages([
      {
        id: 'welcome',
        sender: 'coach',
        badge: 'Fixture Preview',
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
    <div className="min-h-screen bg-[#F6F1E5] text-[#2D4B3A] flex flex-col justify-between overflow-x-clip">
      <PublicHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-[var(--content-max-width)] mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-12 sm:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#E4EBE0] border border-[#445642]/25 px-3.5 py-1.5 text-xs font-semibold text-[#445642]">
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Personal Supplement &amp; Biomarker Tracker</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#2D4B3A] leading-[1.12]">
                Track daily supplements, dosing schedules, and lab markers in one place.
              </h1>

              <p className="text-base sm:text-lg text-[#4A5D4D] leading-relaxed max-w-2xl">
                Organize morning, afternoon, evening, and night doses, monitor 28-day adherence consistency, record bloodwork reference ranges, and export your personal history anytime.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <Link
                  href="/demo"
                  className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-[#2D4B3A] hover:bg-[#20372A] text-[#F6F1E5] text-sm font-semibold transition-colors shadow-sm"
                >
                  <span>Try the demo</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>

                <form action={signInWithGoogle} className="inline-flex">
                  <Button
                    type="submit"
                    variant="outline"
                    className="w-full sm:w-auto h-12 px-5 rounded-xl border-[rgba(45, 75, 58,0.55)] bg-[#FFFFFF] hover:bg-[#E4EBE0] text-[#2D4B3A] hover:text-[#2D4B3A] text-sm font-semibold inline-flex items-center justify-center gap-2.5 cursor-pointer"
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

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#4A5D4D] pt-1">
                <Link
                  href="/login"
                  className="font-semibold text-[#2D4B3A] hover:text-[#7D2A1B] underline underline-offset-4 transition-colors"
                >
                  Sign in with email code
                </Link>
                <span>No account required for the local demo</span>
                <span>CSV export built in</span>
              </div>

              {/* Fact-based workflow highlights */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                <div className="rounded-2xl border border-[#2D4B3A]/14 bg-[#FCF9F2] p-4 shadow-[var(--shadow-card)]">
                  <p className="text-xs font-bold text-[#2D4B3A]">4 Time Windows</p>
                  <p className="text-xs text-[#4A5D4D] mt-1 leading-relaxed">
                    Morning, Afternoon, Evening, and Night dose grouping.
                  </p>
                </div>
                <div className="rounded-2xl border border-[#2D4B3A]/14 bg-[#FCF9F2] p-4 shadow-[var(--shadow-card)]">
                  <p className="text-xs font-bold text-[#2D4B3A]">Lab Reference Bars</p>
                  <p className="text-xs text-[#4A5D4D] mt-1 leading-relaxed">
                    Track bloodwork draws against custom and standard bounds.
                  </p>
                </div>
                <div className="rounded-2xl border border-[#2D4B3A]/14 bg-[#FCF9F2] p-4 shadow-[var(--shadow-card)]">
                  <p className="text-xs font-bold text-[#2D4B3A]">Zero-Lock-In Data</p>
                  <p className="text-xs text-[#4A5D4D] mt-1 leading-relaxed">
                    Export schedules, logs, and biomarkers as CSV anytime.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-xs font-semibold text-[#4A5D4D]">
                  Interactive sample stack ({takenCount}/{DEMO_DOSES.length} · {adherencePct}%)
                </span>
                <button
                  type="button"
                  onClick={handleResetSample}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(45, 75, 58,0.35)] bg-[#FCF9F2] hover:bg-[#E4EBE0] px-2.5 py-1 text-[11px] font-semibold text-[#2D4B3A] transition-colors cursor-pointer"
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
            </div>
          </div>
        </section>

        {/* Section 1: Daily Schedule & Time Slots */}
        <section
          aria-labelledby="landing-schedule-heading"
          className="max-w-[var(--content-max-width)] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 border-t border-[#2D4B3A]/12"
        >
          <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#445642]">
                <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                Daily Schedule &amp; Time Slots
              </span>
              <h2
                id="landing-schedule-heading"
                className="text-2xl sm:text-3xl font-bold tracking-tight text-[#2D4B3A]"
              >
                Structure every dose around real timing windows
              </h2>
              <p className="text-sm text-[#4A5D4D] max-w-2xl">
                Group supplements into four daily windows so fat-soluble vitamins, training compounds, and evening minerals stay separated cleanly.
              </p>
            </div>
            <Link
              href="/demo"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2D4B3A] hover:text-[#7D2A1B] transition-colors shrink-0"
            >
              <span>Open full interactive demo</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          <SectionCard
            title="Today's Sample Protocol"
            subtitle="Tap any time window or dose row below — changes sync live with the 24-hour Day Dial above."
            icon={<Clock className="w-4 h-4 text-[#445642]" />}
            action={
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter schedule by slot">
                <button
                  type="button"
                  onClick={() => setActiveSlot('All')}
                  aria-pressed={activeSlot === 'All'}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer',
                    activeSlot === 'All'
                      ? 'bg-[#2D4B3A] text-[#F6F1E5] border-[#2D4B3A]'
                      : 'bg-[#F6F1E5] text-[#2D4B3A] border-[#2D4B3A]/16 hover:bg-[#E4EBE0]'
                  )}
                >
                  All ({DEMO_DOSES.length})
                </button>
                {DEMO_SLOT_ORDER.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => handleSelectSlot(slot)}
                    aria-pressed={activeSlot === slot}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer',
                      activeSlot === slot
                        ? 'bg-[#2D4B3A] text-[#F6F1E5] border-[#2D4B3A]'
                        : 'bg-[#F6F1E5] text-[#2D4B3A] border-[#2D4B3A]/16 hover:bg-[#E4EBE0]'
                    )}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            }
          >
            <div className="space-y-5">
              {/* 4-slot summary strip */}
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
                        'rounded-2xl border p-3.5 text-left transition-colors cursor-pointer',
                        isActive
                          ? 'bg-[#2D4B3A] border-[#2D4B3A] text-[#F6F1E5]'
                          : 'bg-[#F6F1E5] border-[#2D4B3A]/14 text-[#2D4B3A] hover:bg-[#E4EBE0]'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                          <span
                            aria-hidden="true"
                            className="size-2.5 rounded-full border border-[#FCF9F2]"
                            style={{ backgroundColor: meta.accentHex }}
                          />
                          {slotSummary.slot}
                        </span>
                        <span
                          className={cn(
                            'text-xs font-bold tabular-nums',
                            isActive ? 'text-[#E4EBE0]' : 'text-[#445642]'
                          )}
                        >
                          {slotSummary.taken}/{slotSummary.total}
                        </span>
                      </div>
                      <p
                        className={cn(
                          'text-[11px] font-medium mt-1',
                          isActive ? 'text-[#D5DFCE]' : 'text-[#4A5D4D]'
                        )}
                      >
                        {meta.windowLabel} · {meta.summary}
                      </p>
                    </button>
                  )
                })}
              </div>

              {/* Interactive dose timeline list */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredScheduleDoses.map((dose) => {
                  const isTaken = Boolean(takenMap[dose.id])
                  return (
                    <button
                      key={dose.id}
                      type="button"
                      onClick={() => handleToggleDose(dose.id)}
                      aria-pressed={isTaken}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left relative overflow-hidden transition-colors cursor-pointer',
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
                      <div className="min-w-0 pl-2 space-y-0.5">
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
                        </div>
                        <p className="text-xs text-[#4A5D4D]">
                          {dose.timingLabel} · {dose.note}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'inline-flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors',
                          isTaken
                            ? 'bg-[#2D4B3A] border-[#2D4B3A] text-[#F6F1E5]'
                            : 'bg-[#FFFFFF] border-[rgba(45, 75, 58,0.55)] text-[#2D4B3A]'
                        )}
                      >
                        {isTaken ? <Check className="w-3.5 h-3.5 stroke-[3px]" aria-hidden="true" /> : null}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </SectionCard>
        </section>

        {/* Section 2: Lab Markers & Reference Ranges */}
        <section
          aria-labelledby="landing-labs-heading"
          className="max-w-[var(--content-max-width)] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 border-t border-[#2D4B3A]/12"
        >
          <div className="mb-6 space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#445642]">
              <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
              Lab Markers &amp; Reference Ranges
            </span>
            <h2
              id="landing-labs-heading"
              className="text-2xl sm:text-3xl font-bold tracking-tight text-[#2D4B3A]"
            >
              Visualize bloodwork trends alongside reference bounds
            </h2>
            <p className="text-sm text-[#4A5D4D] max-w-2xl">
              Compare follow-up draws against baseline labs, spot out-of-range markers quickly, and track changes across weeks, quarters, or years.
            </p>
          </div>

          <div
            role="note"
            className="mb-6 p-3.5 rounded-2xl bg-[#E4EBE0] border border-[#445642]/25 flex items-start gap-2.5 text-xs text-[#2D4B3A]"
          >
            <ShieldAlert className="w-4 h-4 text-[#445642] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">
              <strong className="font-bold">Informational tracking only:</strong> Sample reference ranges shown below are for personal recordkeeping demonstration and are not medical advice or diagnosis.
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

        {/* Section 3: Stack Coach & Interaction Checks */}
        <section
          aria-labelledby="landing-coach-heading"
          className="max-w-[var(--content-max-width)] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 border-t border-[#2D4B3A]/12"
        >
          <div className="mb-6 space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#445642]">
              <Brain className="w-3.5 h-3.5" aria-hidden="true" />
              Stack Coach &amp; Interaction Checks
            </span>
            <h2
              id="landing-coach-heading"
              className="text-2xl sm:text-3xl font-bold tracking-tight text-[#2D4B3A]"
            >
              Review timing, spacing, and ingredient overlap
            </h2>
            <p className="text-sm text-[#4A5D4D] max-w-2xl">
              Click a sample question below to inspect instant fixture guidance on your sample stack — zero network or AI calls are sent from this page.
            </p>
          </div>

          <SectionCard
            padding="none"
            className="overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#2D4B3A]/14 bg-[#EFE2D6]/55">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[#E4EBE0] border border-[#445642]/25 text-[#445642]">
                  <Brain className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#2D4B3A]">Stack Coach Preview</h3>
                  <p className="text-xs text-[#4A5D4D]">
                    Sample context: {DEMO_DOSES.length} scheduled supplements · local fixture responses
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center rounded-full bg-[#E4EBE0] border border-[#445642]/25 px-2.5 py-1 text-[11px] font-semibold text-[#445642]">
                Offline Demo
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#2D4B3A]/14 p-5 space-y-2.5 bg-[#F6F1E5]/55">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#4A5D4D]">
                  Sample Questions
                </p>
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
                          'w-full rounded-xl border p-3 text-left transition-colors cursor-pointer space-y-1',
                          isSelected
                            ? 'bg-[#2D4B3A] border-[#2D4B3A] text-[#F6F1E5]'
                            : 'bg-[#FCF9F2] border-[#2D4B3A]/16 text-[#2D4B3A] hover:bg-[#E4EBE0]'
                        )}
                      >
                        <span
                          className={cn(
                            'inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold border',
                            isSelected
                              ? 'bg-[#20372A] text-[#E4EBE0] border-[#E4EBE0]/30'
                              : 'bg-[#EFE2D6] text-[#2D4B3A] border-[#2D4B3A]/15'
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

              <div className="lg:col-span-7 p-5 space-y-3 bg-[#FCF9F2]">
                {coachMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      'p-3.5 rounded-2xl max-w-[92%] text-xs leading-relaxed',
                      msg.sender === 'user'
                        ? 'bg-[#2D4B3A] text-[#F6F1E5] ml-auto'
                        : 'bg-[#F6F1E5] border border-[#2D4B3A]/16 text-[#2D4B3A] mr-auto'
                    )}
                  >
                    <p
                      className={cn(
                        'font-bold text-[10px] uppercase tracking-wider mb-1 flex items-center gap-1.5',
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
            </div>
          </SectionCard>
        </section>

        {/* Bottom CTA */}
        <section className="max-w-[var(--content-max-width)] mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-6">
          <div className="rounded-[var(--radius-card)] bg-[#2D4B3A] text-[#F6F1E5] p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-[var(--shadow-elevated)]">
            <div className="space-y-1.5 max-w-xl">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F6F1E5]">
                Explore the full interactive workspace without creating an account
              </h2>
              <p className="text-sm text-[#D5DFCE] leading-relaxed">
                Test the 24-hour Day Dial, 28-day Consistency Heatmap, Lab Marker charts, and Stack Coach in a local read-only demo.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/demo"
                className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-[#F6F1E5] hover:bg-[#E4EBE0] text-[#2D4B3A] text-sm font-bold transition-colors"
              >
                <span>Open /demo</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center justify-center h-11 px-5 rounded-xl border border-[#D5DFCE]/50 bg-[#20372A] hover:bg-[#1A2E23] text-[#F6F1E5] text-sm font-semibold transition-colors"
              >
                Create account
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
