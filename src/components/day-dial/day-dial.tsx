'use client'

import * as React from 'react'
import { DayDial3D } from './day-dial-3d'
import {
  DayDialSvg,
  type DayDialNextDose,
  type DayDialProps,
  type DayDialSlot,
  type DayDialSlotSummary,
} from './day-dial-svg'

export type { DayDialNextDose, DayDialProps, DayDialSlot, DayDialSlotSummary }

const noopSubscribe = () => () => {}
const getClientMounted = () => true
const getServerMounted = () => false

export function DayDial(props: DayDialProps) {
  const isMounted = React.useSyncExternalStore(
    noopSubscribe,
    getClientMounted,
    getServerMounted
  )

  if (!isMounted || props.disable3D) {
    return <DayDialSvg {...props} dialMode="svg" />
  }

  return <DayDial3D {...props} />
}
