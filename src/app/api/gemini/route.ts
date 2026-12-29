import { generateText, type ModelMessage } from 'ai'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { z } from 'zod'
import { checkRateLimit, validateImageDataUrl } from '@/lib/api-guard'
import {
    classifyGeminiError,
    getGeminiCandidateModels,
    hasOwnProtoKey,
    redactGeminiSecrets,
} from '@/lib/gemini'

const SAFETY_SYSTEM_PROMPT = `You are the SuppSync wellness and supplement tracking assistant.
Strict safety rules:
- Never provide a medical diagnosis or prescribe treatments.
- Never recommend supplement doses beyond the product label.
- Refer the user to a doctor or pharmacist for prescription medicines, medical conditions, pregnancy or nursing, and abnormal lab results.
- Direct urgent or severe symptoms to seek emergency medical care immediately.
- If the request explicitly asks for structured JSON extraction (such as extracting lab markers from a report image or generating strict JSON fields), follow the requested JSON schema precisely without adding extra markdown outside the JSON.`

const geminiRequestSchema = z
    .object({
        prompt: z
            .string()
            .trim()
            .min(1, 'A non-empty prompt string is required')
            .max(8000, 'Prompt must be 8000 characters or fewer'),
        image: z.string().optional(),
    })
    .strict()

export async function POST(req: Request) {
    try {
        const supabase = await createClient()
        const {
            data: { user },
            error: authError,
        } = await supabase.auth.getUser()
        if (authError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        const rate = checkRateLimit(`gemini:${user.id}`, {
            maxRequests: 20,
            windowMs: 60_000,
        })
        if (!rate.allowed) {
            return NextResponse.json(
                { error: 'Too many AI requests. Please wait a moment and try again.' },
                {
                    status: 429,
                    headers: { 'Retry-After': String(rate.retryAfterSeconds) },
                }
            )
        }

        let rawBody: unknown
        try {
            rawBody = await req.json()
        } catch {
            return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 })
        }

        if (hasOwnProtoKey(rawBody)) {
            return NextResponse.json({ error: 'Invalid JSON payload keys' }, { status: 400 })
        }

        const parsed = geminiRequestSchema.safeParse(rawBody)
        if (!parsed.success) {
            const firstIssue = parsed.error.issues[0]?.message || 'Invalid request payload'
            return NextResponse.json({ error: firstIssue }, { status: 400 })
        }

        const { prompt, image } = parsed.data

        let validatedImage: { base64: string; mimeType: string } | null = null
        if (image !== undefined) {
            const imgCheck = validateImageDataUrl(image)
            if (!imgCheck.ok) {
                return NextResponse.json({ error: imgCheck.error }, { status: imgCheck.status })
            }
            validatedImage = {
                base64: imgCheck.base64,
                mimeType: imgCheck.mimeType,
            }
        }

        const apiKey = process.env.GEMINI_API_KEY?.trim()
        if (!apiKey) {
            const classified = classifyGeminiError(new Error('Missing GEMINI_API_KEY'))
            return NextResponse.json(
                { error: classified.message, code: classified.code },
                { status: classified.status }
            )
        }

        const google = createGoogleGenerativeAI({ apiKey })
        const candidateModels = getGeminiCandidateModels()

        let lastError: unknown = null
        for (const modelName of candidateModels) {
            try {
                let result
                if (validatedImage) {
                    const messages: ModelMessage[] = [
                        {
                            role: 'user',
                            content: [
                                { type: 'text', text: prompt },
                                {
                                    type: 'image',
                                    image: validatedImage.base64,
                                    mediaType: validatedImage.mimeType,
                                },
                            ],
                        },
                    ]

                    result = await generateText({
                        model: google(modelName),
                        system: SAFETY_SYSTEM_PROMPT,
                        messages,
                    })
                } else {
                    result = await generateText({
                        model: google(modelName),
                        system: SAFETY_SYSTEM_PROMPT,
                        prompt,
                    })
                }

                if (!result.text || !result.text.trim()) {
                    throw new Error(`Model ${modelName} returned an empty response.`)
                }

                return NextResponse.json({ response: result.text })
            } catch (err: unknown) {
                lastError = err
                const msg = redactGeminiSecrets(err instanceof Error ? err.message : String(err))
                console.warn(`Gemini Model [${modelName}] unavailable (${msg}). Trying fallback...`)
            }
        }

        const classified = classifyGeminiError(lastError)
        return NextResponse.json(
            { error: classified.message, code: classified.code },
            { status: classified.status }
        )
    } catch (error: unknown) {
        const msg = redactGeminiSecrets(error instanceof Error ? error.message : String(error))
        console.error('GEMINI API ERROR:', msg)
        const classified = classifyGeminiError(error)
        return NextResponse.json(
            { error: classified.message, code: classified.code },
            { status: classified.status }
        )
    }
}
