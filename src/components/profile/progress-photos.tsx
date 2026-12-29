'use client'

import { useState, useRef } from 'react'
import { Camera, Image as ImageIcon, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/ui/empty-state'
import { useHavenShell } from '@/components/haven/haven-shell-context'

type ProgressPhoto = {
    id: string
    url: string
    label: string
    created_at: string
}

function readStoredPhotos(): ProgressPhoto[] {
    if (typeof window === 'undefined') return []
    try {
        const stored = localStorage.getItem('suppsync-progress-photos')
        if (stored) {
            const parsed = JSON.parse(stored)
            if (Array.isArray(parsed)) return parsed as ProgressPhoto[]
        }
    } catch {
        // ignore corrupted or restricted local storage
    }
    return []
}

export function ProgressPhotos() {
    const { showToast } = useHavenShell()
    const [photos, setPhotos] = useState<ProgressPhoto[]>(readStoredPhotos)
    const [isCapturing, setIsCapturing] = useState(false)
    const [label, setLabel] = useState('')
    const [storageError, setStorageError] = useState<string | null>(null)
    const fileRef = useRef<HTMLInputElement>(null)

    const savePhotos = (updated: ProgressPhoto[], toastMsg?: string) => {
        setStorageError(null)
        try {
            localStorage.setItem('suppsync-progress-photos', JSON.stringify(updated))
            setPhotos(updated)
            if (toastMsg) showToast(toastMsg)
        } catch {
            setStorageError(
                'Browser storage quota exceeded. Remove an older photo before adding a new one.'
            )
        }
    }

    const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        const reader = new FileReader()
        reader.onload = (event) => {
            const dataUrl = event.target?.result as string
            if (!dataUrl) return
            const newPhoto: ProgressPhoto = {
                id: Date.now().toString(),
                url: dataUrl,
                label:
                    label.trim() ||
                    new Date().toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                    }),
                created_at: new Date().toISOString(),
            }
            savePhotos([newPhoto, ...photos], 'Progress photo saved')
            setIsCapturing(false)
            setLabel('')
        }
        reader.readAsDataURL(file)
        e.target.value = ''
    }

    const deletePhoto = (id: string) => {
        savePhotos(
            photos.filter((p) => p.id !== id),
            'Progress photo removed'
        )
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <Camera className="w-4 h-4 text-[var(--hv-accent-ink)]" aria-hidden="true" />
                    <h3 className="text-[17.5px] font-semibold tracking-tight text-[var(--hv-text)]">
                        Progress Photos
                    </h3>
                </div>
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setIsCapturing((prev) => !prev)}
                >
                    {isCapturing ? 'Cancel' : '+ Add photo'}
                </Button>
            </div>

            {storageError && (
                <div
                    role="alert"
                    className="rounded-[20px] border border-[var(--hv-destructive-border)] bg-[var(--hv-destructive-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--hv-destructive-text)]"
                >
                    {storageError}
                </div>
            )}

            {isCapturing && (
                <div className="rounded-[24px] border border-[var(--hv-line)] bg-[var(--hv-card)] p-4 space-y-3">
                    <Input
                        value={label}
                        onChange={(e) => setLabel(e.target.value)}
                        placeholder="Label (e.g. Week 4 Front)"
                        aria-label="Progress photo label"
                    />
                    <input
                        ref={fileRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={handleFile}
                        className="hidden"
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                        <Button
                            type="button"
                            variant="mint"
                            size="sm"
                            onClick={() => fileRef.current?.click()}
                        >
                            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Camera</span>
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                if (fileRef.current) {
                                    fileRef.current.removeAttribute('capture')
                                    fileRef.current.click()
                                    fileRef.current.setAttribute('capture', 'environment')
                                }
                            }}
                        >
                            <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Gallery</span>
                        </Button>
                    </div>
                </div>
            )}

            {photos.length === 0 ? (
                <EmptyState
                    icon={<Camera className="w-5 h-5" />}
                    title="No progress photos yet"
                    description="Save local check-in photos in this browser to compare changes over time."
                    className="py-7"
                    action={
                        !isCapturing ? (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setIsCapturing(true)}
                            >
                                Add first photo
                            </Button>
                        ) : undefined
                    }
                />
            ) : (
                <div className="grid grid-cols-2 gap-3">
                    {photos.map((photo) => (
                        <div
                            key={photo.id}
                            className="relative group rounded-[22px] overflow-hidden border border-[var(--hv-line)] bg-[var(--hv-card)]"
                        >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={photo.url}
                                alt={photo.label}
                                className="w-full h-32 object-cover"
                            />
                            <div className="inset-x-0 bottom-0 bg-[var(--hv-card)] border-t border-[var(--hv-line)] px-2.5 py-2">
                                <p className="text-xs text-[var(--hv-text)] font-semibold truncate">
                                    {photo.label}
                                </p>
                                <p className="text-[11px] text-[var(--hv-mute)]">
                                    {new Date(photo.created_at).toLocaleDateString('en-US', {
                                        month: 'short',
                                        day: 'numeric',
                                    })}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => deletePhoto(photo.id)}
                                className="absolute top-2 right-2 bg-[var(--hv-glass-strong)] hover:bg-[#e56b5e] text-[var(--hv-text)] hover:text-[#1b1d19] border border-[var(--hv-border-strong)] p-1.5 rounded-full opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                                aria-label={`Delete ${photo.label}`}
                            >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}
