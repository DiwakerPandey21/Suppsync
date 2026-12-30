'use client'

import { Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { signInWithGoogle } from './actions'
import { Button } from '@/components/ui/button'
import { LogoStacked } from '@/components/ui/logo'
import { EmailOtpForm } from '@/components/auth/email-otp-form'
import { AuthPreview } from '@/components/auth/auth-preview'
import { HavenShell } from '@/components/haven/haven-shell'
import { Card, Window } from '@/components/haven/haven-controls'
import { useHavenShell } from '@/components/haven/haven-shell-context'

const AUTH_ERROR_MESSAGES: Record<string, string> = {
    'auth-failure':
        'Sign-up could not be completed. Please try again with Google or an email verification code.',
    access_denied: 'Sign-up was canceled or denied. Please try again when ready.',
    expired: 'Your verification link or code expired. Please request a new one.',
    invalid_code: 'That verification code was invalid. Please double-check and try again.',
    session_expired: 'Your session expired. Please sign in again.',
}

function getAuthErrorMessage(errorParam: string | null): string | null {
    if (!errorParam) return null
    return (
        AUTH_ERROR_MESSAGES[errorParam] ??
        'Sign-up could not be completed. Please try again.'
    )
}

function RegisterErrorBanner() {
    const searchParams = useSearchParams()
    const errorMessage = getAuthErrorMessage(searchParams.get('error'))

    if (!errorMessage) return null

    return (
        <div
            role="alert"
            className="mb-5 rounded-[20px] border border-[var(--hv-destructive-border)] bg-[var(--hv-destructive-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--hv-destructive-text)]"
        >
            {errorMessage}
        </div>
    )
}

export default function RegisterPage() {
    const { toast, dismissToast } = useHavenShell()

    return (
        <HavenShell
            toast={toast}
            onDismissToast={dismissToast}
        >
            <Window strong>
                <div className="grid grid-cols-1 lg:grid-cols-2 items-center gap-8 w-full p-2 sm:p-4">
                    <div className="w-full max-w-md mx-auto space-y-5">
                        <Card index={0} className="p-6 sm:p-7">
                            <div className="flex flex-col items-center text-center mb-6">
                                <div className="inline-flex items-center justify-center rounded-2xl bg-[#ECE6DC]/95 px-4 py-3 mb-1">
                                    <LogoStacked className="h-24 w-24" />
                                </div>
                                <h1 className="text-2xl font-bold text-[var(--hv-text)] mt-3">
                                    Create your account
                                </h1>
                                <p className="text-sm text-[var(--hv-mute)] mt-2 leading-relaxed max-w-xs">
                                    Sign up with Google or email to save your supplement stack, daily routines, and goals.
                                </p>
                            </div>

                            <Suspense fallback={null}>
                                <RegisterErrorBanner />
                            </Suspense>

                            <form action={signInWithGoogle} className="flex flex-col gap-4">
                                <Button
                                    type="submit"
                                    className="w-full h-12 text-sm font-semibold flex items-center justify-center gap-3 cursor-pointer"
                                >
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        viewBox="0 0 24 24"
                                        className="w-5 h-5 shrink-0"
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
                                    Sign up with Google
                                </Button>
                            </form>

                            <div className="my-5 flex items-center gap-3">
                                <div className="h-px flex-1 bg-[var(--hv-line)]" />
                                <span className="text-xs font-medium text-[var(--hv-mute)]">
                                    or continue with email
                                </span>
                                <div className="h-px flex-1 bg-[var(--hv-line)]" />
                            </div>

                            <EmailOtpForm mode="register" />

                            <div className="mt-6 text-center text-xs text-[var(--hv-mute)]">
                                Already have an account?{' '}
                                <Link
                                    href="/login"
                                    className="font-semibold text-[var(--hv-accent-ink)] hover:text-[var(--hv-accent-warm)] underline underline-offset-4"
                                >
                                    Sign in
                                </Link>
                            </div>
                        </Card>

                        <div className="flex items-center justify-center gap-4 text-xs text-[var(--hv-mute)]">
                            <Link href="/privacy" className="hover:text-[var(--hv-text)] transition-colors">
                                Privacy
                            </Link>
                            <span>·</span>
                            <Link href="/terms" className="hover:text-[var(--hv-text)] transition-colors">
                                Terms
                            </Link>
                            <span>·</span>
                            <Link href="/disclaimer" className="hover:text-[var(--hv-text)] transition-colors">
                                Disclaimer
                            </Link>
                        </div>
                    </div>

                    <div className="w-full max-w-lg mx-auto">
                        <AuthPreview />
                    </div>
                </div>
            </Window>
        </HavenShell>
    )
}
