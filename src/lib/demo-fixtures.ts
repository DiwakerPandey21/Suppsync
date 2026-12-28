import type {
  DayDialSlot,
  DayDialSlotSummary,
} from '@/components/day-dial/day-dial'
import type {
  BiomarkerEvaluation,
  BiomarkerRecord,
  BiomarkerReferenceInfo,
} from '@/components/labs/biomarker-card'
import type { AdherenceData } from '@/components/dashboard/consistency-heatmap'
import { getLocalDateString } from '@/lib/stats-helpers'

export interface DemoDoseItem {
  id: string
  name: string
  dosage: string
  slot: DayDialSlot
  timingLabel: string
  category: string
  colorHex: string
  note: string
  defaultTaken: boolean
}

export interface DemoBiomarkerFixture {
  id: string
  name: string
  history: BiomarkerRecord[]
  rangeInfo: BiomarkerReferenceInfo
  evaluation: BiomarkerEvaluation
  formattedLatestDate: string
}

export interface DemoCoachQAItem {
  id: string
  prompt: string
  badge: string
  answer: string
}

export const DEMO_SLOT_ORDER: readonly DayDialSlot[] = [
  'Morning',
  'Afternoon',
  'Evening',
  'Night',
]

export const DEMO_SLOT_WINDOWS: Record<
  DayDialSlot,
  {
    windowLabel: string
    accentHex: string
    inkHex: string
    summary: string
  }
> = {
  Morning: {
    windowLabel: '6a–12p',
    accentHex: '#7B1928',
    inkHex: '#7B1928',
    summary: 'Fat-soluble essentials & hydration with breakfast',
  },
  Afternoon: {
    windowLabel: '12p–5p',
    accentHex: '#1B6B78',
    inkHex: '#1B6B78',
    summary: 'Training performance & daily cellular energy',
  },
  Evening: {
    windowLabel: '5p–9p',
    accentHex: '#C84B28',
    inkHex: '#A82117',
    summary: 'Mineral replenishment separated from morning calcium/iron',
  },
  Night: {
    windowLabel: '9p–6a',
    accentHex: '#54101B',
    inkHex: '#54101B',
    summary: 'Wind-down & sleep quality support before bed',
  },
}

export const DEMO_DOSES: readonly DemoDoseItem[] = [
  {
    id: 'demo-d3-k2',
    name: 'Vitamin D3 + K2',
    dosage: '2000 IU / 100 mcg',
    slot: 'Morning',
    timingLabel: '7:30 AM · With breakfast',
    category: 'Foundational',
    colorHex: '#7B1928',
    note: 'Take with a meal containing dietary fat for absorption.',
    defaultTaken: true,
  },
  {
    id: 'demo-omega-3',
    name: 'Omega-3 EPA/DHA',
    dosage: '1000 mg',
    slot: 'Morning',
    timingLabel: '7:30 AM · With breakfast',
    category: 'Cardio & Joint',
    colorHex: '#7B1928',
    note: 'Pair with morning meal to minimize fish oil aftertaste.',
    defaultTaken: true,
  },
  {
    id: 'demo-electrolytes',
    name: 'Sodium + Potassium Electrolytes',
    dosage: '1 scoop',
    slot: 'Morning',
    timingLabel: '8:15 AM · Hydration',
    category: 'Hydration',
    colorHex: '#1B6B78',
    note: 'Supports morning hydration before training.',
    defaultTaken: true,
  },
  {
    id: 'demo-creatine',
    name: 'Creatine Monohydrate',
    dosage: '5 g',
    slot: 'Afternoon',
    timingLabel: '1:00 PM · Post-workout',
    category: 'Performance',
    colorHex: '#1B6B78',
    note: 'Consistent daily intake maintains muscle saturation.',
    defaultTaken: true,
  },
  {
    id: 'demo-citrulline',
    name: 'L-Citrulline',
    dosage: '6 g',
    slot: 'Afternoon',
    timingLabel: '4:00 PM · Pre-session',
    category: 'Performance',
    colorHex: '#1B6B78',
    note: 'Log 30–45 minutes before resistance training.',
    defaultTaken: false,
  },
  {
    id: 'demo-magnesium',
    name: 'Magnesium Glycinate',
    dosage: '300 mg',
    slot: 'Evening',
    timingLabel: '7:30 PM · With dinner',
    category: 'Recovery',
    colorHex: '#C84B28',
    note: 'Chelated glycinate form for evening recovery.',
    defaultTaken: false,
  },
  {
    id: 'demo-zinc',
    name: 'Zinc Picolinate',
    dosage: '15 mg',
    slot: 'Evening',
    timingLabel: '8:00 PM · After dinner',
    category: 'Immunity',
    colorHex: '#C84B28',
    note: 'Taken with food to prevent stomach discomfort.',
    defaultTaken: false,
  },
  {
    id: 'demo-theanine',
    name: 'L-Theanine',
    dosage: '200 mg',
    slot: 'Night',
    timingLabel: '10:00 PM · Before sleep',
    category: 'Sleep',
    colorHex: '#54101B',
    note: 'Calm evening wind-down without next-day grogginess.',
    defaultTaken: false,
  },
]

export function buildDemoDayDialSlots(
  doses: readonly DemoDoseItem[],
  takenMap: Readonly<Record<string, boolean>>
): DayDialSlotSummary[] {
  return DEMO_SLOT_ORDER.map((slot) => {
    const slotDoses = doses.filter((d) => d.slot === slot)
    return {
      slot,
      total: slotDoses.length,
      taken: slotDoses.filter((d) => Boolean(takenMap[d.id])).length,
      nextDoses: slotDoses.map((d) => ({
        id: d.id,
        name: d.name,
        dosage: d.dosage,
        taken: Boolean(takenMap[d.id]),
      })),
    }
  })
}

export function createInitialDemoTakenMap(): Record<string, boolean> {
  const initial: Record<string, boolean> = {}
  for (const dose of DEMO_DOSES) {
    initial[dose.id] = dose.defaultTaken
  }
  return initial
}

const HEATMAP_PATTERN_27_DAYS: readonly number[] = [
  75, 100, 100, 88, 100, 63, 100,
  100, 88, 100, 100, 75, 50, 100,
  100, 100, 88, 100, 100, 100, 75,
  88, 100, 100, 100, 88, 100,
]

export function buildDemoHeatmapData(todayPct: number): AdherenceData[] {
  const now = new Date()
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const result: AdherenceData[] = []

  for (let i = 27; i >= 1; i--) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - i)
    const patternIdx = 27 - i
    result.push({
      date: getLocalDateString(d),
      percentage: HEATMAP_PATTERN_27_DAYS[patternIdx] ?? 100,
    })
  }

  result.push({
    date: getLocalDateString(base),
    percentage: Math.min(100, Math.max(0, Math.round(todayPct))),
  })

  return result
}

export const DEMO_BIOMARKERS: readonly DemoBiomarkerFixture[] = [
  {
    id: 'bio-vit-d',
    name: 'Vitamin D (25-OH)',
    formattedLatestDate: 'Dec 20, 2026',
    rangeInfo: {
      min: 40,
      max: 80,
      range: '40 - 80',
      unit: 'ng/mL',
      desc: 'Supports bone mineral density, immune regulation, and hormone balance.',
    },
    evaluation: {
      label: 'In Range',
      tone: 'positive',
    },
    history: [
      {
        id: 'vd-4',
        name: 'Vitamin D (25-OH)',
        value: 56,
        unit: 'ng/mL',
        record_date: '2026-12-20',
        notes: 'Steady on 2000 IU D3 + K2 with breakfast',
      },
      {
        id: 'vd-3',
        name: 'Vitamin D (25-OH)',
        value: 49,
        unit: 'ng/mL',
        record_date: '2026-11-12',
        notes: 'Consistent morning dosing',
      },
      {
        id: 'vd-2',
        name: 'Vitamin D (25-OH)',
        value: 38,
        unit: 'ng/mL',
        record_date: '2026-09-25',
        notes: 'Started daily 2000 IU protocol',
      },
      {
        id: 'vd-1',
        name: 'Vitamin D (25-OH)',
        value: 31,
        unit: 'ng/mL',
        record_date: '2026-07-18',
        notes: 'Baseline summer bloodwork',
      },
    ],
  },
  {
    id: 'bio-ferritin',
    name: 'Ferritin',
    formattedLatestDate: 'Dec 20, 2026',
    rangeInfo: {
      min: 30,
      max: 150,
      range: '30 - 150',
      unit: 'ng/mL',
      desc: 'Iron storage protein supporting oxygen transport and endurance.',
    },
    evaluation: {
      label: 'Below Range',
      tone: 'warning',
    },
    history: [
      {
        id: 'fe-4',
        name: 'Ferritin',
        value: 26,
        unit: 'ng/mL',
        record_date: '2026-12-20',
        notes: 'Flagged for physician follow-up',
      },
      {
        id: 'fe-3',
        name: 'Ferritin',
        value: 29,
        unit: 'ng/mL',
        record_date: '2026-11-12',
        notes: 'High-volume marathon block',
      },
      {
        id: 'fe-2',
        name: 'Ferritin',
        value: 36,
        unit: 'ng/mL',
        record_date: '2026-09-25',
        notes: 'Mid-season check',
      },
      {
        id: 'fe-1',
        name: 'Ferritin',
        value: 44,
        unit: 'ng/mL',
        record_date: '2026-07-18',
        notes: 'Baseline draw',
      },
    ],
  },
  {
    id: 'bio-testosterone',
    name: 'Total Testosterone',
    formattedLatestDate: 'Dec 20, 2026',
    rangeInfo: {
      min: 350,
      max: 900,
      range: '350 - 900',
      unit: 'ng/dL',
      desc: 'Anabolic signaling marker tracked alongside sleep, zinc, and training load.',
    },
    evaluation: {
      label: 'In Range',
      tone: 'positive',
    },
    history: [
      {
        id: 'tt-4',
        name: 'Total Testosterone',
        value: 645,
        unit: 'ng/dL',
        record_date: '2026-12-20',
        notes: 'Morning fasted draw at 8:00 AM',
      },
      {
        id: 'tt-3',
        name: 'Total Testosterone',
        value: 610,
        unit: 'ng/dL',
        record_date: '2026-11-12',
        notes: 'Post-deload week',
      },
      {
        id: 'tt-2',
        name: 'Total Testosterone',
        value: 575,
        unit: 'ng/dL',
        record_date: '2026-09-25',
        notes: 'Peak training volume',
      },
      {
        id: 'tt-1',
        name: 'Total Testosterone',
        value: 590,
        unit: 'ng/dL',
        record_date: '2026-07-18',
        notes: 'Baseline draw',
      },
    ],
  },
]

export const DEMO_COACH_QA: readonly DemoCoachQAItem[] = [
  {
    id: 'qa-zinc-magnesium',
    prompt: 'How should I space Zinc and Magnesium?',
    badge: 'Mineral Spacing',
    answer:
      'In this sample stack, Magnesium Glycinate (300 mg) is logged with dinner at 7:30 PM and Zinc Picolinate (15 mg) at 8:00 PM with food. At standard moderate doses (15 mg zinc), taking both with an evening meal works well for many routines; if you take higher supplemental zinc (>= 40 mg), separating zinc and magnesium by ~2 hours helps avoid mineral transport competition.',
  },
  {
    id: 'qa-vitamin-d3',
    prompt: 'When is the best time for Vitamin D3 + K2?',
    badge: 'Absorption',
    answer:
      'Vitamin D3 + K2 (2000 IU / 100 mcg) is scheduled in your Morning slot (7:30 AM) alongside Omega-3 EPA/DHA and breakfast. Because both D3 and K2 are fat-soluble, taking them with a meal that contains healthy fats improves absorption compared to a fasted morning routine.',
  },
  {
    id: 'qa-creatine',
    prompt: 'Does Creatine need strict pre-workout timing?',
    badge: 'Consistency',
    answer:
      'Creatine Monohydrate (5 g) works through daily tissue saturation rather than an acute stimulant window. Keeping it anchored to a reliable daily cue — like your 1:00 PM post-workout shake — matters more than hitting an exact minute.',
  },
  {
    id: 'qa-evening-overlap',
    prompt: 'Check my evening & night stack for overlap',
    badge: 'Stack Check',
    answer:
      'Evening & Night slots contain Magnesium Glycinate (300 mg), Zinc Picolinate (15 mg), and L-Theanine (200 mg). None of these overlap on active ingredients or contain stimulants before bed. Keep Zinc paired with food rather than on an empty stomach before sleep.',
  },
]

export function resolveDemoCoachReply(question: string): string {
  const q = question.toLowerCase()
  if (q.includes('zinc') || q.includes('magnesium') || q.includes('mineral')) {
    return DEMO_COACH_QA[0].answer
  }
  if (q.includes('vitamin d') || q.includes('d3') || q.includes('k2') || q.includes('omega')) {
    return DEMO_COACH_QA[1].answer
  }
  if (q.includes('creatine') || q.includes('citrulline') || q.includes('workout')) {
    return DEMO_COACH_QA[2].answer
  }
  if (
    q.includes('sleep') ||
    q.includes('night') ||
    q.includes('theanine') ||
    q.includes('overlap') ||
    q.includes('interaction') ||
    q.includes('evening')
  ) {
    return DEMO_COACH_QA[3].answer
  }
  return 'Demo Stack Coach runs locally using fixture data (no AI API calls). Your sample 8-item stack splits fat-soluble Vitamin D3 + K2 and Omega-3 into Morning with food, performance items (Creatine, L-Citrulline) into Afternoon, minerals (Magnesium, Zinc) into Evening, and L-Theanine into Night. Sign in to run live AI stack reviews against your own supplements and lab history.'
}
