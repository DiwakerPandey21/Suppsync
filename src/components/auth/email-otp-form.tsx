'use client'

import { FormEvent, useState } from 'react'
import { Loader2, MailCheck, ArrowLeft, RotateCw } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface EmailOtpFormProps {
    mode?: 'login' | 'register'
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function EmailOtpForm({ mode = 'login' }: EmailOtpFormProps) {
    const [step, setStep] = useState<'email' | 'verify'>('email')
    const [email, setEmail] = useState('')
    const [code, setCode] = useState('')
    const [isSending, setIsSending] = useState(false)
    const [isVerifying, setIsVerifying] = useState(false)
    const [errorMessage, setErrorMessage] = useState<string | null>(null)
    const [statusMessage, setStatusMessage] = useState<string | null>(null)

    const sendOtp = async (trimmedEmail: string) => {
        const supabase = createClient()
        const { error } = await supabase.auth.signInWithOtp({
            email: trimmedEmail,
            options: {
                shouldCreateUser: true,
                emailRedirectTo: `${window.location.origin}/auth/callback`,
            },
        })
        return error
    }

    const handleSendCode = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setErrorMessage(null)
        setStatusMessage(null)

        const trimmedEmail = email.trim()
        if (!trimmedEmail) {
            setErrorMessage('Please enter your email address.')
            return
        }
        if (!EMAIL_PATTERN.test(trimmedEmail)) {
            setErrorMessage('Please enter a valid email address.')
            return
        }

        setIsSending(true)
        try {
            const error = await sendOtp(trimmedEmail)
            if (error) {
                setErrorMessage(error.message || 'Could not send verification code. Please try again.')
                return
            }

            setEmail(trimmedEmail)
            setCode('')
            setStep('verify')
            setStatusMessage(`Enter the 6-digit code sent to ${trimmedEmail}`)
        } catch {
            setErrorMessage('Network error while sending code. Please try again.')
        } finally {
            setIsSending(false)
        }
    }

    const handleResendCode = async () => {
        const trimmedEmail = email.trim()
        if (!trimmedEmail || isSending || isVerifying) return

        setErrorMessage(null)
        setIsSending(true)
        try {
            const error = await sendOtp(trimmedEmail)
            if (error) {
                setErrorMessage(error.message || 'Could not resend verification code. Please try again.')
                return
            }
            setStatusMessage(`Enter the 6-digit code sent to ${trimmedEmail}`)
        } catch {
            setErrorMessage('Network error while resending code. Please try again.')
        } finally {
            setIsSending(false)
        }
    }

    const handleVerifyCode = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setErrorMessage(null)

        const trimmedEmail = email.trim()
        const trimmedCode = code.trim()
        if (!trimmedCode) {
            setErrorMessage('Please enter the verification code from your email.')
            return
        }
        if (!/^\d{6,8}$/.test(trimmedCode)) {
            setErrorMessage('Enter the 6-digit numeric code sent to your email.')
            return
        }

        setIsVerifying(true)
        try {
            const supabase = createClient()
            const { error } = await supabase.auth.verifyOtp({
                email: trimmedEmail,
                token: trimmedCode,
                type: 'email',
            })

            if (error) {
                setErrorMessage(error.message || 'Invalid or expired code. Please try again.')
                return
            }

            window.location.assign('/dashboard')
        } catch {
            setErrorMessage('Network error while verifying code. Please try again.')
        } finally {
            setIsVerifying(false)
        }
    }

    const handleResetEmail = () => {
        setStep('email')
        setCode('')
        setErrorMessage(null)
        setStatusMessage(null)
    }

    return (
        <div className="space-y-4" data-auth-mode={mode}>
            {errorMessage && (
                <div
                    role="alert"
                    className="rounded-xl border border-[#CF2D20] bg-[#F3DDD4] px-3.5 py-2.5 text-xs font-medium text-[#A82117]"
                >
                    {errorMessage}
                </div>
            )}

            {step === 'email' ? (
                <form onSubmit={handleSendCode} className="space-y-3.5" noValidate>
                    <div className="space-y-1.5 text-left">
                        <label
                            htmlFor="otp-email"
                            className="block text-xs font-semibold text-[#7B1928]"
                        >
                            Email address
                        </label>
                        <Input
                            id="otp-email"
                            name="email"
                            type="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(event) => setEmail(event.target.value)}
                            disabled={isSending}
                            className="h-11 rounded-xl border-[rgba(123,25,40,0.55)] bg-[#FFFFFF] px-3.5 text-sm text-[#7B1928] placeholder:text-[#8B313C]"
                        />
                    </div>

                    <Button
                        type="submit"
                        disabled={isSending}
                        className="w-full h-11 rounded-xl bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] text-sm font-semibold cursor-pointer transition-colors"
                    >
                        {isSending ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                Sending 6-digit code...
                            </>
                        ) : (
                            'Send 6-digit code'
                        )}
                    </Button>
                </form>
            ) : (
                <form onSubmit={handleVerifyCode} className="space-y-3.5" noValidate>
                    {statusMessage && (
                        <div
                            role="status"
                            className="flex items-start gap-2.5 rounded-xl border border-[#1B6B78]/40 bg-[#E5F9FC] px-3.5 py-2.5 text-xs font-medium text-[#1B6B78]"
                        >
                            <MailCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#1B6B78]" aria-hidden="true" />
                            <span>{statusMessage}</span>
                        </div>
                    )}

                    <div className="space-y-1.5 text-left">
                        <label
                            htmlFor="otp-code"
                            className="block text-xs font-semibold text-[#7B1928]"
                        >
                            Verification code
                        </label>
                        <Input
                            id="otp-code"
                            name="code"
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={8}
                            placeholder="123456"
                            value={code}
                            onChange={(event) => setCode(event.target.value.replace(/\s+/g, ''))}
                            disabled={isVerifying}
                            className="h-11 rounded-xl border-[rgba(123,25,40,0.55)] bg-[#FFFFFF] px-3.5 text-center font-mono text-base tracking-[0.25em] text-[#7B1928] placeholder:text-[#8B313C] placeholder:tracking-[0.25em]"
                        />
                    </div>

                    <Button
                        type="submit"
                        disabled={isVerifying || isSending}
                        className="w-full h-11 rounded-xl bg-[#7B1928] hover:bg-[#54101B] text-[#F8ECE1] text-sm font-semibold cursor-pointer transition-colors"
                    >
                        {isVerifying ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                Verifying...
                            </>
                        ) : (
                            'Verify & sign in'
                        )}
                    </Button>

                    <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                            type="button"
                            onClick={handleResendCode}
                            disabled={isSending || isVerifying}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B6B78] hover:text-[#7B1928] disabled:opacity-50 cursor-pointer transition-colors"
                        >
                            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                            {isSending ? 'Resending...' : 'Resend code'}
                        </button>

                        <button
                            type="button"
                            onClick={handleResetEmail}
                            disabled={isSending || isVerifying}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B313C] hover:text-[#7B1928] disabled:opacity-50 cursor-pointer transition-colors"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                            Use a different email
                        </button>
                    </div>
                </form>
            )}
        </div>
    )
}
