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

    // Keep callbacks fresh without triggering re-renders of the scanner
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
                const res = await fetch(`https://world.openfoodfacts.org/api/v0/product/${decodedText}.json`)
                const data = await res.json()

                if (data.status === 1 && data.product) {
                    onResultRef.current({
                        name: data.product.product_name || data.product.product_name_en || '',
                        brand: data.product.brands ? data.product.brands.split(',')[0] : '',
                    })

                    if (scannerRef.current) await scannerRef.current.clear()
                    onCloseRef.current()
                } else {
                    setErrorMsg(`Barcode ${decodedText} not found in database. Try manual entry.`)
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
        <div className="w-full bg-[#FCF9F2] border border-[rgba(45, 75, 58,0.25)] rounded-xl overflow-hidden relative">
            <div className="bg-[#EFE2D6] px-4 py-2.5 border-b border-[rgba(45, 75, 58,0.18)] flex justify-between items-center">
                <div className="flex items-center text-sm font-semibold text-[#2D4B3A]">
                    <Camera className="w-4 h-4 mr-2 text-[#2D4B3A]" />
                    Scan Barcode
                </div>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Close scanner"
                    className="h-7 w-7 text-[#2D4B3A] hover:bg-[#E4EBE0] rounded-full"
                    onClick={async () => {
                        if (scannerRef.current) await scannerRef.current.clear()
                        onClose()
                    }}
                >
                    <X className="w-4 h-4" />
                </Button>
            </div>

            <div className="relative bg-[#FCF9F2] min-h-[250px] flex items-center justify-center p-2">
                {isProcessing && (
                    <div className="absolute inset-0 z-10 bg-[#1A2E23]/85 backdrop-blur-sm flex flex-col items-center justify-center text-[#F6F1E5]">
                        <Loader2 className="w-8 h-8 animate-spin text-[#E4EBE0] mb-3" />
                        <p className="font-medium text-sm">Looking up product...</p>
                    </div>
                )}

                <div id="reader" className="w-full" />
            </div>

            {errorMsg && (
                <div className="bg-[#9A3422]/10 border-t border-[#9A3422]/30 px-4 py-3">
                    <p className="text-xs text-[#7D2A1B] text-center font-semibold">{errorMsg}</p>
                </div>
            )}

            <style
                dangerouslySetInnerHTML={{
                    __html: `
                #reader { border: none !important; color: #2D4B3A !important; }
                #reader img { display: none !important; }
                #reader button {
                    max-width: 90%;
                    margin: 8px auto;
                    display: block;
                    background: #2D4B3A;
                    color: #FCF9F2;
                    border: none;
                    padding: 8px 16px;
                    border-radius: 8px;
                    font-size: 14px;
                    font-weight: 600;
                    cursor: pointer;
                }
                #reader button:hover {
                    background: #20372A;
                }
                #reader select {
                    max-width: 90%;
                    margin: 8px auto;
                    display: block;
                    background: #FCF9F2;
                    color: #2D4B3A;
                    border: 1px solid rgba(45, 75, 58,0.55);
                    padding: 6px 10px;
                    border-radius: 8px;
                    font-size: 13px;
                }
                #reader a { display: none !important; }
                #reader span { color: #4A5D4D !important; }
                #reader__scan_region { min-height: 200px; }
            `,
                }}
            />
        </div>
    )
}
