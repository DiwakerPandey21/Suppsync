'use client'

import React, { forwardRef } from 'react'
import { Flame, FlaskConical, Pill, Sparkles, Trophy, Zap } from 'lucide-react'
import type { ResolvedTheme } from '@/lib/theme'

export interface StoryBadgeHighlight {
    id: string
    name: string
    rarity?: string
}

export interface ShareSummaryCardProps {
    theme: ResolvedTheme
    displayName: string
    username?: string
    bio?: string
    memberSince: string
    level: number
    adherencePct: number | null
    currentStreak: number
    totalLogsTaken: number
    supplementCount: number
    biomarkerCount: number
    trackedMarkersCount: number
    daysActive: number
    unlockedBadges: readonly StoryBadgeHighlight[]
    totalBadgesCount: number
    previewScale?: number
}

interface StoryThemeSpec {
    label: string
    background: string
    glowOrbTop: string
    glowOrbBottom: string
    text: string
    mute: string
    accentInk: string
    accentWarm: string
    cardBg: string
    cardBorder: string
    badgeBg: string
    badgeBorder: string
    warmBg: string
    warmBorder: string
    logoPillBg: string
    logoPillBorder: string
    ringTrack: string
    ringStroke: string
    ringGlow: string
    avatarRing: string
    divider: string
}

export const STORY_THEME_SPECS: Record<ResolvedTheme, StoryThemeSpec> = {
    sage: {
        label: 'Sage (Default)',
        background: 'linear-gradient(158deg, #f3f7ef 0%, #dde6d5 52%, #c5cfb9 100%)',
        glowOrbTop: 'radial-gradient(circle, rgba(126, 145, 114, 0.34) 0%, transparent 70%)',
        glowOrbBottom: 'radial-gradient(circle, rgba(186, 152, 111, 0.24) 0%, transparent 70%)',
        text: '#1c261b',
        mute: '#3b4b38',
        accentInk: '#2d5238',
        accentWarm: '#5c4630',
        cardBg: 'rgba(255, 255, 255, 0.80)',
        cardBorder: 'rgba(63, 82, 56, 0.22)',
        badgeBg: 'rgba(45, 82, 56, 0.12)',
        badgeBorder: 'rgba(45, 82, 56, 0.26)',
        warmBg: 'rgba(92, 70, 48, 0.11)',
        warmBorder: 'rgba(92, 70, 48, 0.26)',
        logoPillBg: '#ffffff',
        logoPillBorder: 'rgba(63, 82, 56, 0.22)',
        ringTrack: 'rgba(63, 82, 56, 0.18)',
        ringStroke: '#2d5238',
        ringGlow: 'none',
        avatarRing: '#2d5238',
        divider: 'rgba(63, 82, 56, 0.20)',
    },
    morning: {
        label: 'Morning',
        background: 'linear-gradient(158deg, #fffdf0 0%, #fbf0be 52%, #f4e29a 100%)',
        glowOrbTop: 'radial-gradient(circle, rgba(255, 238, 138, 0.62) 0%, transparent 70%)',
        glowOrbBottom: 'radial-gradient(circle, rgba(202, 160, 62, 0.28) 0%, transparent 70%)',
        text: '#241f0e',
        mute: '#4a4120',
        accentInk: '#4c4f0a',
        accentWarm: '#7a4706',
        cardBg: 'rgba(255, 254, 244, 0.82)',
        cardBorder: 'rgba(112, 92, 24, 0.22)',
        badgeBg: 'rgba(122, 98, 20, 0.12)',
        badgeBorder: 'rgba(122, 98, 20, 0.28)',
        warmBg: 'rgba(122, 71, 6, 0.11)',
        warmBorder: 'rgba(122, 71, 6, 0.26)',
        logoPillBg: '#ffffff',
        logoPillBorder: 'rgba(112, 92, 24, 0.22)',
        ringTrack: 'rgba(112, 92, 24, 0.18)',
        ringStroke: '#6b5d08',
        ringGlow: 'none',
        avatarRing: '#6b5d08',
        divider: 'rgba(112, 92, 24, 0.20)',
    },
    afternoon: {
        label: 'Afternoon',
        background: 'linear-gradient(158deg, #fff7ed 0%, #fde0be 50%, #f8c490 100%)',
        glowOrbTop: 'radial-gradient(circle, rgba(255, 174, 96, 0.56) 0%, transparent 70%)',
        glowOrbBottom: 'radial-gradient(circle, rgba(212, 118, 48, 0.28) 0%, transparent 70%)',
        text: '#28190d',
        mute: '#54351e',
        accentInk: '#8b3709',
        accentWarm: '#6e3406',
        cardBg: 'rgba(255, 250, 244, 0.82)',
        cardBorder: 'rgba(139, 68, 20, 0.22)',
        badgeBg: 'rgba(168, 76, 18, 0.12)',
        badgeBorder: 'rgba(168, 76, 18, 0.28)',
        warmBg: 'rgba(139, 55, 9, 0.11)',
        warmBorder: 'rgba(139, 55, 9, 0.26)',
        logoPillBg: '#ffffff',
        logoPillBorder: 'rgba(139, 68, 20, 0.22)',
        ringTrack: 'rgba(139, 68, 20, 0.18)',
        ringStroke: '#8b3709',
        ringGlow: 'none',
        avatarRing: '#8b3709',
        divider: 'rgba(139, 68, 20, 0.20)',
    },
    evening: {
        label: 'Evening',
        background: 'linear-gradient(158deg, #f2f8ff 0%, #dbeafe 52%, #c4dcfa 100%)',
        glowOrbTop: 'radial-gradient(circle, rgba(150, 192, 244, 0.56) 0%, transparent 70%)',
        glowOrbBottom: 'radial-gradient(circle, rgba(96, 148, 224, 0.26) 0%, transparent 70%)',
        text: '#132136',
        mute: '#2f4566',
        accentInk: '#164785',
        accentWarm: '#28406e',
        cardBg: 'rgba(250, 253, 255, 0.82)',
        cardBorder: 'rgba(22, 71, 133, 0.22)',
        badgeBg: 'rgba(22, 71, 133, 0.12)',
        badgeBorder: 'rgba(22, 71, 133, 0.26)',
        warmBg: 'rgba(40, 64, 110, 0.11)',
        warmBorder: 'rgba(40, 64, 110, 0.24)',
        logoPillBg: '#ffffff',
        logoPillBorder: 'rgba(22, 71, 133, 0.22)',
        ringTrack: 'rgba(22, 71, 133, 0.16)',
        ringStroke: '#164785',
        ringGlow: 'none',
        avatarRing: '#164785',
        divider: 'rgba(22, 71, 133, 0.18)',
    },
    night: {
        label: 'Night',
        background: 'linear-gradient(158deg, #0b1012 0%, #101b19 52%, #172e28 100%)',
        glowOrbTop: 'radial-gradient(circle, rgba(126, 232, 208, 0.24) 0%, transparent 70%)',
        glowOrbBottom: 'radial-gradient(circle, rgba(227, 251, 176, 0.20) 0%, transparent 70%)',
        text: '#f5fbf9',
        mute: '#d2e2dc',
        accentInk: '#7ee8d0',
        accentWarm: '#e3fbb0',
        cardBg: 'rgba(255, 255, 255, 0.07)',
        cardBorder: 'rgba(126, 232, 208, 0.26)',
        badgeBg: 'rgba(60, 196, 180, 0.20)',
        badgeBorder: 'rgba(126, 232, 208, 0.38)',
        warmBg: 'rgba(227, 251, 176, 0.15)',
        warmBorder: 'rgba(227, 251, 176, 0.35)',
        logoPillBg: '#ECE6DC',
        logoPillBorder: 'rgba(126, 232, 208, 0.42)',
        ringTrack: 'rgba(126, 232, 208, 0.20)',
        ringStroke: '#7ee8d0',
        ringGlow: '0 0 36px rgba(126, 232, 208, 0.32)',
        avatarRing: '#7ee8d0',
        divider: 'rgba(126, 232, 208, 0.22)',
    },
}

export const ShareSummaryCard = forwardRef<HTMLDivElement, ShareSummaryCardProps>(
    function ShareSummaryCard(
        {
            theme,
            displayName,
            username,
            bio,
            memberSince,
            level,
            adherencePct,
            currentStreak,
            totalLogsTaken,
            supplementCount,
            biomarkerCount,
            trackedMarkersCount,
            daysActive,
            unlockedBadges,
            totalBadgesCount,
            previewScale = 0.25,
        },
        ref
    ) {
        const spec = STORY_THEME_SPECS[theme] ?? STORY_THEME_SPECS.sage
        const safeInitial = (displayName || username || 'A').charAt(0).toUpperCase()
        const safeAdherence =
            adherencePct !== null && Number.isFinite(adherencePct)
                ? Math.max(0, Math.min(100, Math.round(adherencePct)))
                : null
        const ringRadius = 116
        const ringCircumference = 2 * Math.PI * ringRadius
        const ringProgress = safeAdherence !== null ? safeAdherence : 0
        const ringOffset = ringCircumference * (1 - ringProgress / 100)
        const visibleBadges = unlockedBadges.slice(0, 3)

        return (
            <div
                ref={ref}
                data-theme={theme}
                data-story-canvas="1080x1920"
                style={{
                    width: '1080px',
                    height: '1920px',
                    transform: `scale(${previewScale})`,
                    transformOrigin: 'top left',
                    background: spec.background,
                    color: spec.text,
                }}
                className="relative left-0 top-0 p-16 flex flex-col justify-between overflow-hidden select-none"
            >
                {/* Ambient decorative radial highlights */}
                <div
                    aria-hidden="true"
                    className="absolute -top-36 -right-32 w-[680px] h-[680px] rounded-full pointer-events-none"
                    style={{ background: spec.glowOrbTop }}
                />
                <div
                    aria-hidden="true"
                    className="absolute -bottom-44 -left-32 w-[720px] h-[720px] rounded-full pointer-events-none"
                    style={{ background: spec.glowOrbBottom }}
                />

                {/* Band 1: Brand Header Band */}
                <header
                    data-band="brand-header"
                    className="relative z-10 flex items-center justify-between gap-6 pb-8"
                    style={{ borderBottom: `2px solid ${spec.divider}` }}
                >
                    <div
                        className="inline-flex items-center px-7 py-4 rounded-full shadow-sm"
                        style={{
                            backgroundColor: spec.logoPillBg,
                            border: `2px solid ${spec.logoPillBorder}`,
                        }}
                    >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src="/assets/suppsync-logo-horizontal.png"
                            alt="SuppSync"
                            loading="eager"
                            decoding="sync"
                            className="h-14 w-auto object-contain"
                        />
                    </div>

                    <div className="flex items-center gap-4">
                        <span
                            className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full text-2xl font-semibold tracking-tight"
                            style={{
                                backgroundColor: spec.badgeBg,
                                border: `2px solid ${spec.badgeBorder}`,
                                color: spec.accentInk,
                            }}
                        >
                            <Sparkles className="w-6 h-6" aria-hidden="true" />
                            <span>Protocol Summary</span>
                        </span>
                        <span
                            className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-2xl font-bold tabular-nums"
                            style={{
                                backgroundColor: spec.warmBg,
                                border: `2px solid ${spec.warmBorder}`,
                                color: spec.accentWarm,
                            }}
                        >
                            <Zap className="w-6 h-6" aria-hidden="true" />
                            <span>Level {level}</span>
                        </span>
                    </div>
                </header>

                {/* Band 2: Identity Band */}
                <section
                    data-band="identity"
                    className="relative z-10 rounded-[44px] p-11 flex items-center gap-9"
                    style={{
                        backgroundColor: spec.cardBg,
                        border: `2px solid ${spec.cardBorder}`,
                    }}
                >
                    <div
                        className="w-36 h-36 rounded-full p-2 shrink-0 flex items-center justify-center shadow-lg"
                        style={{
                            border: `4px solid ${spec.avatarRing}`,
                            backgroundColor: spec.cardBg,
                        }}
                    >
                        <div
                            className="w-full h-full rounded-full flex items-center justify-center font-display text-6xl font-bold text-[#1d3a35]"
                            style={{
                                background:
                                    'linear-gradient(135deg, #e3fbb0 0%, #8ef0d6 45%, #3cc4b4 100%)',
                            }}
                        >
                            {safeInitial}
                        </div>
                    </div>

                    <div className="min-w-0 flex-1 space-y-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-4">
                            <h2
                                className="font-display text-5xl font-bold tracking-tight truncate"
                                style={{ color: spec.text }}
                            >
                                {displayName}
                            </h2>
                            <span
                                className="text-2xl font-semibold shrink-0 px-5 py-2 rounded-full"
                                style={{
                                    backgroundColor: spec.badgeBg,
                                    border: `1.5px solid ${spec.badgeBorder}`,
                                    color: spec.accentInk,
                                }}
                            >
                                Member since {memberSince}
                            </span>
                        </div>

                        {username ? (
                            <p
                                className="text-3xl font-semibold tracking-tight"
                                style={{ color: spec.accentInk }}
                            >
                                @{username}
                            </p>
                        ) : null}

                        <p
                            className="text-[26px] leading-snug line-clamp-2"
                            style={{ color: spec.mute }}
                        >
                            {bio || 'Tracking daily supplements, labs, and training consistency.'}
                        </p>
                    </div>
                </section>

                {/* Band 3: Adherence Centerpiece & 2x2 Metrics Grid */}
                <section
                    data-band="metrics-centerpiece"
                    className="relative z-10 space-y-8"
                >
                    {/* Large Adherence Ring Showcase */}
                    <div
                        className="rounded-[48px] p-11 flex items-center justify-between gap-10"
                        style={{
                            backgroundColor: spec.cardBg,
                            border: `2px solid ${spec.cardBorder}`,
                            boxShadow: spec.ringGlow,
                        }}
                    >
                        <div className="relative w-[290px] h-[290px] shrink-0 flex items-center justify-center">
                            <svg
                                viewBox="0 0 280 280"
                                className="w-full h-full -rotate-90"
                                aria-hidden="true"
                            >
                                <circle
                                    cx="140"
                                    cy="140"
                                    r={ringRadius}
                                    fill="transparent"
                                    stroke={spec.ringTrack}
                                    strokeWidth="22"
                                />
                                <circle
                                    cx="140"
                                    cy="140"
                                    r={ringRadius}
                                    fill="transparent"
                                    stroke={spec.ringStroke}
                                    strokeWidth="22"
                                    strokeDasharray={ringCircumference}
                                    strokeDashoffset={ringOffset}
                                    strokeLinecap="round"
                                />
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                                <span
                                    className="font-display text-6xl font-bold tabular-nums leading-none"
                                    style={{ color: spec.text }}
                                >
                                    {safeAdherence !== null ? `${safeAdherence}%` : '—'}
                                </span>
                                <span
                                    className="text-xl font-semibold mt-2"
                                    style={{ color: spec.mute }}
                                >
                                    7-Day Rate
                                </span>
                            </div>
                        </div>

                        <div className="flex-1 space-y-4">
                            <span
                                className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-xl font-semibold"
                                style={{
                                    backgroundColor: spec.badgeBg,
                                    border: `1.5px solid ${spec.badgeBorder}`,
                                    color: spec.accentInk,
                                }}
                            >
                                7-Day Adherence
                            </span>
                            <h3
                                className="font-display text-4xl font-bold leading-tight"
                                style={{ color: spec.text }}
                            >
                                {safeAdherence !== null
                                    ? safeAdherence >= 85
                                        ? 'Locked-in daily protocol execution'
                                        : 'Building steady daily momentum'
                                    : 'Protocol ready for daily tracking'}
                            </h3>
                            <p className="text-2xl leading-relaxed" style={{ color: spec.mute }}>
                                {daysActive} active tracking {daysActive === 1 ? 'day' : 'days'} recorded across{' '}
                                {supplementCount} active {supplementCount === 1 ? 'supplement' : 'supplements'}.
                            </p>
                        </div>
                    </div>

                    {/* 2x2 Bold Metric Cards */}
                    <div className="grid grid-cols-2 gap-7">
                        <div
                            className="rounded-[40px] p-9 space-y-3"
                            style={{
                                backgroundColor: spec.cardBg,
                                border: `2px solid ${spec.cardBorder}`,
                            }}
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-2xl font-semibold" style={{ color: spec.mute }}>
                                    Streak Days
                                </span>
                                <Flame className="w-8 h-8" style={{ color: spec.accentWarm }} aria-hidden="true" />
                            </div>
                            <div
                                className="font-display text-6xl font-bold tabular-nums"
                                style={{ color: spec.accentWarm }}
                            >
                                {currentStreak} {currentStreak === 1 ? 'Day' : 'Days'}
                            </div>
                            <p className="text-xl font-medium" style={{ color: spec.mute }}>
                                Consecutive logged days
                            </p>
                        </div>

                        <div
                            className="rounded-[40px] p-9 space-y-3"
                            style={{
                                backgroundColor: spec.cardBg,
                                border: `2px solid ${spec.cardBorder}`,
                            }}
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-2xl font-semibold" style={{ color: spec.mute }}>
                                    Doses Logged
                                </span>
                                <Zap className="w-8 h-8" style={{ color: spec.accentInk }} aria-hidden="true" />
                            </div>
                            <div
                                className="font-display text-6xl font-bold tabular-nums"
                                style={{ color: spec.accentInk }}
                            >
                                {totalLogsTaken}
                            </div>
                            <p className="text-xl font-medium" style={{ color: spec.mute }}>
                                Total completed doses
                            </p>
                        </div>

                        <div
                            className="rounded-[40px] p-9 space-y-3"
                            style={{
                                backgroundColor: spec.cardBg,
                                border: `2px solid ${spec.cardBorder}`,
                            }}
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-2xl font-semibold" style={{ color: spec.mute }}>
                                    Active Stack
                                </span>
                                <Pill className="w-8 h-8" style={{ color: spec.accentInk }} aria-hidden="true" />
                            </div>
                            <div
                                className="font-display text-6xl font-bold tabular-nums"
                                style={{ color: spec.text }}
                            >
                                {supplementCount}
                            </div>
                            <p className="text-xl font-medium" style={{ color: spec.mute }}>
                                Tracked supplements
                            </p>
                        </div>

                        <div
                            className="rounded-[40px] p-9 space-y-3"
                            style={{
                                backgroundColor: spec.cardBg,
                                border: `2px solid ${spec.cardBorder}`,
                            }}
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-2xl font-semibold" style={{ color: spec.mute }}>
                                    Lab Entries
                                </span>
                                <FlaskConical className="w-8 h-8" style={{ color: spec.accentWarm }} aria-hidden="true" />
                            </div>
                            <div
                                className="font-display text-6xl font-bold tabular-nums"
                                style={{ color: spec.text }}
                            >
                                {biomarkerCount}
                            </div>
                            <p className="text-xl font-medium" style={{ color: spec.mute }}>
                                {trackedMarkersCount} tracked {trackedMarkersCount === 1 ? 'marker' : 'markers'}
                            </p>
                        </div>
                    </div>
                </section>

                {/* Band 4: Milestones & Highlights Band */}
                <section
                    data-band="milestones"
                    className="relative z-10 rounded-[44px] p-10 space-y-6"
                    style={{
                        backgroundColor: spec.cardBg,
                        border: `2px solid ${spec.cardBorder}`,
                    }}
                >
                    <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                            <Trophy className="w-8 h-8" style={{ color: spec.accentWarm }} aria-hidden="true" />
                            <h3 className="font-display text-3xl font-bold" style={{ color: spec.text }}>
                                Milestones &amp; Highlights
                            </h3>
                        </div>
                        <span
                            className="px-5 py-2 rounded-full text-xl font-bold tabular-nums"
                            style={{
                                backgroundColor: spec.badgeBg,
                                border: `1.5px solid ${spec.badgeBorder}`,
                                color: spec.accentInk,
                            }}
                        >
                            {unlockedBadges.length}/{totalBadgesCount} Unlocked
                        </span>
                    </div>

                    {visibleBadges.length > 0 ? (
                        <div className="grid grid-cols-3 gap-5">
                            {visibleBadges.map((badge) => (
                                <div
                                    key={badge.id}
                                    className="rounded-[28px] p-6 space-y-2"
                                    style={{
                                        backgroundColor: spec.badgeBg,
                                        border: `1.5px solid ${spec.badgeBorder}`,
                                    }}
                                >
                                    {badge.rarity ? (
                                        <span
                                            className="inline-block text-lg font-bold uppercase tracking-wider"
                                            style={{ color: spec.accentWarm }}
                                        >
                                            {badge.rarity}
                                        </span>
                                    ) : null}
                                    <p
                                        className="font-display text-2xl font-bold leading-snug"
                                        style={{ color: spec.text }}
                                    >
                                        {badge.name}
                                    </p>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div
                            className="rounded-[28px] p-6 flex items-center justify-between gap-6"
                            style={{
                                backgroundColor: spec.warmBg,
                                border: `1.5px solid ${spec.warmBorder}`,
                            }}
                        >
                            <p className="text-2xl font-semibold" style={{ color: spec.text }}>
                                Consistency foundation underway — log doses to unlock protocol badges.
                            </p>
                            <span
                                className="text-2xl font-bold shrink-0 tabular-nums"
                                style={{ color: spec.accentWarm }}
                            >
                                {daysActive}d Active
                            </span>
                        </div>
                    )}
                </section>

                {/* Band 5: Footer Band */}
                <footer
                    data-band="footer"
                    className="relative z-10 pt-8 flex items-center justify-between gap-6"
                    style={{ borderTop: `2px solid ${spec.divider}` }}
                >
                    <div className="flex items-center gap-5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src="/assets/suppsync-app-icon.png"
                            alt="SuppSync App Icon"
                            loading="eager"
                            decoding="sync"
                            className="w-16 h-16 rounded-2xl object-cover shadow-md"
                            style={{ border: `2px solid ${spec.cardBorder}` }}
                        />
                        <div className="space-y-1">
                            <p className="font-display text-3xl font-bold" style={{ color: spec.text }}>
                                Tracked with SuppSync
                            </p>
                            <p className="text-xl font-medium" style={{ color: spec.mute }}>
                                {spec.label} Edition · Daily Supplement &amp; Lab Protocol
                            </p>
                        </div>
                    </div>

                    <span
                        className="px-6 py-3 rounded-full text-2xl font-bold"
                        style={{
                            backgroundColor: spec.badgeBg,
                            border: `2px solid ${spec.badgeBorder}`,
                            color: spec.accentInk,
                        }}
                    >
                        {username ? `@${username}` : `Level ${level}`}
                    </span>
                </footer>
            </div>
        )
    }
)
