'use client'

import { useEffect, useRef, useState } from 'react'
import { Html5QrcodeScanner, Html5QrcodeSupportedFormats } from 'html5-qrcode'
import { Camera, X, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

export interface ScannedProduct {
    name: string
    brand: string
}

interface BarcodeScannerProps {
    onResult: (product: ScannedProduct) => void
    onClose: () => void
}

export function BarcodeScanner({ onResult, onClose }: BarcodeScannerProps) {
    const scannerRef = useRef<Html5QrcodeScanner | null>(null)
    const [isProcessing, setIsProcessing] = useState(false)
    const [errorMsg, setErrorMsg] = useState('')

    const onResultRef = useRef(onResult)
    const onCloseRef = useRef(onClose)
    const isProcessingRef = useRef(isProcessing)

    useEffect(() => {
        onResultRef.current = onResult
        onCloseRef.current = onClose
        isProcessingRef.current = isProcessing
    }, [onResult, onClose, isProcessing])

    useEffect(() => {
        scannerRef.current = new Html5QrcodeScanner(
            'reader',
            {
                fps: 10,
                qrbox: { width: 250, height: 150 },
                formatsToSupport: [
                    Html5QrcodeSupportedFormats.EAN_13,
                    Html5QrcodeSupportedFormats.EAN_8,
                    Html5QrcodeSupportedFormats.UPC_A,
                    Html5QrcodeSupportedFormats.UPC_E,
                    Html5QrcodeSupportedFormats.CODE_128,
                    Html5QrcodeSupportedFormats.CODE_39,
                ],
                rememberLastUsedCamera: true,
            },
            false
        )

        const onScanSuccess = async (decodedText: string) => {
            if (isProcessingRef.current) return

            if (scannerRef.current) {
                scannerRef.current.pause(true)
            }

            setIsProcessing(true)
            setErrorMsg('')

            try {
                const cleanedCode = decodedText.trim()
                if (!/^[0-9A-Za-z-]{4,32}$/.test(cleanedCode)) {
                    setErrorMsg('Invalid barcode format. Try scanning a standard product barcode or enter manually.')
                    if (scannerRef.current) scannerRef.current.resume()
                    return
                }

                const res = await fetch(
                    `https://world.openfoodfacts.org/api/v0/product/${encodeURIComponent(cleanedCode)}.json`
                )
                const data = await res.json()

                if (data.status === 1 && data.product) {
                    onResultRef.current({
                        name: data.product.product_name || data.product.product_name_en || '',
                        brand: data.product.brands ? data.product.brands.split(',')[0] : '',
                    })

                    if (scannerRef.current) await scannerRef.current.clear()
                    onCloseRef.current()
                } else {
                    setErrorMsg(`Barcode ${cleanedCode} not found in database. Try manual entry.`)
                    if (scannerRef.current) scannerRef.current.resume()
                }
            } catch (err) {
                console.error('API Error fetching barcode', err)
                setErrorMsg('Network error looking up product.')
                if (scannerRef.current) scannerRef.current.resume()
            } finally {
                setIsProcessing(false)
            }
        }

        const onScanFailure = () => {
            // html5-qrcode continuously fires failures when no barcode is in frame.
        }

        scannerRef.current.render(onScanSuccess, onScanFailure)

        return () => {
            if (scannerRef.current) {
                scannerRef.current.clear().catch((e) => console.error('Cleanup error:', e))
            }
        }
    }, [])

    return (
        <div className="w-full bg-[var(--hv-card)] border border-[var(--hv-line)] rounded-2xl overflow-hidden relative text-[var(--hv-text)]">
            <div className="bg-[var(--hv-pill-bg)] px-4 py-2.5 border-b border-[var(--hv-line)] flex justify-between items-center">
                <div className="flex items-center text-sm font-semibold text-[var(--hv-text)]">
                    <Camera className="w-4 h-4 mr-2 text-[var(--hv-accent-ink)]" />
                    Scan Barcode
                </div>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Close scanner"
                    className="h-7 w-7 rounded-full"
                    onClick={async () => {
                        if (scannerRef.current) await scannerRef.current.clear()
                        onClose()
                    }}
                >
                    <X className="w-4 h-4" />
                </Button>
            </div>

            <div className="relative bg-[var(--hv-card)] min-h-[250px] flex items-center justify-center p-2">
                {isProcessing && (
                    <div className="absolute inset-0 z-10 bg-[var(--hv-glass-strong)] flex flex-col items-center justify-center text-[var(--hv-text)]">
                        <Loader2 className="w-8 h-8 animate-spin text-[var(--hv-accent-ink)] mb-3" />
                        <p className="font-medium text-sm">Looking up product...</p>
                    </div>
                )}

                <div id="reader" className="w-full" />
            </div>

            {errorMsg && (
                <div className="bg-[var(--hv-destructive-bg)] border-t border-[var(--hv-destructive-border)] px-4 py-3">
                    <p className="text-xs text-[var(--hv-destructive-text)] text-center font-semibold">{errorMsg}</p>
                </div>
            )}
        </div>
    )
}
