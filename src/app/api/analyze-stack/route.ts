import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { GoogleGenerativeAI } from '@google/generative-ai'

interface StackSupplementInput {
    name?: string
    brand?: string
    form?: string
    category?: string
}

export async function POST(request: Request) {
    try {
        const supabase = await createClient()

        // 1. Authenticate User
        const {
            data: { user },
            error: authError,
        } = await supabase.auth.getUser()
        if (authError || !user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // 2. Parse & validate request body
        let body: { supplements?: unknown; goals?: unknown }
        try {
            body = await request.json()
        } catch {
            return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 })
        }

        const { supplements, goals } = body

        if (!Array.isArray(supplements) || supplements.length === 0) {
            return NextResponse.json(
                { error: 'Supplements must be a non-empty array.' },
                { status: 400 }
            )
        }

        const validSupplements = supplements.filter(
            (s): s is StackSupplementInput & { name: string } =>
                typeof s === 'object' &&
                s !== null &&
                typeof (s as StackSupplementInput).name === 'string' &&
                (s as StackSupplementInput).name!.trim().length > 0
        )

        if (validSupplements.length === 0) {
            return NextResponse.json(
                { error: 'At least one supplement with a valid name is required.' },
                { status: 400 }
            )
        }

        // 3. Initialize Gemini
        const apiKey = process.env.GEMINI_API_KEY
        if (!apiKey) {
            console.error('GEMINI_API_KEY is missing from environment variables.')
            return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
        }

        const genAI = new GoogleGenerativeAI(apiKey)
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' })

        // 4. Construct the prompt
        let prompt = `You are a knowledgeable sports supplement coach and nutrition specialist. Analyze the user's current supplement stack.\n`

        if (typeof goals === 'string' && goals.trim()) {
            prompt += `The user's primary fitness goals are: ${goals.trim()}.\n`
        }

        prompt += `\nHere is their current stack:\n`
        validSupplements.forEach((sup) => {
            prompt += `- ${sup.name.trim()} ${sup.brand ? `(${sup.brand})` : ''} [Form: ${sup.form || 'N/A'}, Category: ${sup.category || 'N/A'}]\n`
        })

        prompt += `\nPlease provide a structured analysis with the following:\n`
        prompt += `1. **Overall Assessment:** A brief 2-3 sentence overview of this stack regarding their goals.\n`
        prompt += `2. **Synergies:** What combinations in this stack work well together?\n`
        prompt += `3. **Potential Interactions / Warnings:** Are there any negative interactions? (e.g., competing absorption, excessive stimulants, contraindications).\n`
        prompt += `4. **Optimal Timing:** Recommend the best time of day to take each of these for absorption and adherence.\n`
        prompt += `5. **Gaps & Redundancies:** Based on their goals and current stack, note any missing staples or overlapping ingredients.`

        prompt += `\nFormat your response in clean, easy-to-read Markdown.`

        // 5. Generate Content
        const result = await model.generateContent(prompt)
        const responseText = result.response.text()

        return NextResponse.json({ result: responseText })
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Internal Server Error'
        console.error('AI Analysis Error:', error)
        return NextResponse.json({ error: message }, { status: 500 })
    }
}
