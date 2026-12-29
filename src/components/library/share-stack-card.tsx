'use client'

import React, { forwardRef } from 'react'
import { Flame } from 'lucide-react'
import type { ResolvedTheme } from '@/lib/theme'
import {
    DEFAULT_SUPPLEMENT_COLOR,
    safeColorHex,
    type Supplement,
} from '@/lib/library-helpers'
import { STORY_THEME_SPECS } from '@/components/profile/share-summary-card'

export interface ShareStackCardProps {
    theme: ResolvedTheme
    shareHandle: string
    supplements: readonly Supplement[]
    adherence7dPct: number | null
    currentStreak: number
}

export const ShareStackCard = forwardRef<HTMLDivElement, ShareStackCardProps>(
    function ShareStackCard(
        { theme, shareHandle, supplements, adherence7dPct, currentStreak },
        ref
    ) {
        const spec = STORY_THEME_SPECS[theme] ?? STORY_THEME_SPECS.afternoon
        const visibleSupplements = supplements.slice(0, 5)
        const overflowCount = Math.max(0, supplements.length - 5)

        return (
            <div
                ref={ref}
                data-theme={theme}
                data-share-stack-card="true"
                style={{
                    background: spec.background,
                    border: `1px solid ${spec.cardBorder}`,
                    color: spec.text,
                    boxShadow: spec.ringGlow,
                }}
                className="relative rounded-[24px] overflow-hidden p-4 space-y-3"
            >
                {/* Header: Official SuppSync horizontal logo pill + 7d Adherence pill */}
                <div className="flex items-center justify-between gap-2">
                    <div
                        className="inline-flex items-center px-2.5 py-1 rounded-full shrink-0"
                        style={{
                            backgroundColor: spec.logoPillBg,
                            border: `1px solid ${spec.logoPillBorder}`,
                        }}
                    >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src="/assets/suppsync-logo-horizontal.png"
                            alt="SuppSync"
                            loading="eager"
                            decoding="sync"
                            className="h-4 w-auto object-contain"
                        />
                    </div>

                    <span
                        className="px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 tabular-nums"
                        style={{
                            backgroundColor: spec.badgeBg,
                            border: `1px solid ${spec.badgeBorder}`,
                            color: spec.accentInk,
                        }}
                    >
                        {adherence7dPct !== null
                            ? `${adherence7dPct}% Adherence`
                            : `${supplements.length} ${supplements.length === 1 ? 'Item' : 'Items'}`}
                    </span>
                </div>

                {/* Identity row */}
                <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                        <span
                            className="text-[10px] font-semibold uppercase tracking-wider block"
                            style={{ color: spec.mute }}
                        >
                            Daily Stack
                        </span>
                        <h3
                            className="font-display text-sm font-bold leading-tight truncate mt-0.5"
                            style={{ color: spec.text }}
                        >
                            {shareHandle}
                        </h3>
                    </div>
                    <span
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                        style={{
                            backgroundColor: spec.warmBg,
                            border: `1px solid ${spec.warmBorder}`,
                            color: spec.accentWarm,
                        }}
                    >
                        {spec.label}
                    </span>
                </div>

                {/* Up to 5 Supplement Rows */}
                <div className="space-y-1.5">
                    {supplements.length === 0 ? (
                        <p
                            className="text-[11px] px-3 py-2.5 rounded-xl text-center"
                            style={{
                                backgroundColor: spec.cardBg,
                                border: `1px solid ${spec.cardBorder}`,
                                color: spec.mute,
                            }}
                        >
                            Add supplements to generate your stack card.
                        </p>
                    ) : (
                        <>
                            {visibleSupplements.map((s, idx) => (
                                <div
                                    key={s.id || `share-${idx}`}
                                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl"
                                    style={{
                                        backgroundColor: spec.cardBg,
                                        border: `1px solid ${spec.cardBorder}`,
                                    }}
                                >
                                    <div className="flex items-center space-x-2 min-w-0">
                                        <div
                                            className="w-2.5 h-2.5 rounded-full shrink-0"
                                            style={{
                                                backgroundColor: safeColorHex(
                                                    s.color_hex,
                                                    DEFAULT_SUPPLEMENT_COLOR
                                                ),
                                            }}
                                        />
                                        <span
                                            className="text-[11px] font-semibold truncate"
                                            style={{ color: spec.text }}
                                        >
                                            {s.name}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                        <span
                                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                                            style={{
                                                backgroundColor: spec.badgeBg,
                                                color: spec.accentInk,
                                            }}
                                        >
                                            {s.category || s.form || 'Supplement'}
                                        </span>
                                        {s.form &&
                                        s.category &&
                                        s.form.toLowerCase() !== 'supplement' &&
                                        s.form.toLowerCase() !== s.category.toLowerCase() ? (
                                            <span
                                                className="text-[10px] font-medium"
                                                style={{ color: spec.mute }}
                                            >
                                                {s.form}
                                            </span>
                                        ) : null}
                                    </div>
                                </div>
                            ))}
                            {overflowCount > 0 && (
                                <p
                                    className="text-[10px] font-semibold text-center pt-0.5 tabular-nums"
                                    style={{ color: spec.mute }}
                                >
                                    + {overflowCount} more {overflowCount === 1 ? 'supplement' : 'supplements'}
                                </p>
                            )}
                        </>
                    )}
                </div>

                {/* Streak Footer */}
                <div
                    className="flex justify-between items-center pt-2"
                    style={{ borderTop: `1px solid ${spec.divider}` }}
                >
                    <span
                        className="text-[11px] font-semibold inline-flex items-center space-x-1 tabular-nums"
                        style={{ color: spec.accentWarm }}
                    >
                        <Flame className="w-3 h-3" aria-hidden="true" />
                        <span>{currentStreak} Day Streak</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src="/assets/suppsync-app-icon.png"
                            alt="SuppSync Icon"
                            loading="eager"
                            decoding="sync"
                            className="w-4 h-4 rounded-md object-cover"
                        />
                        <span
                            className="text-[10px] font-semibold"
                            style={{ color: spec.mute }}
                        >
                            SuppSync
                        </span>
                    </div>
                </div>
            </div>
        )
    }
)
