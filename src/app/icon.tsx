import { ImageResponse } from 'next/og'

export const size = {
  width: 32,
  height: 32,
}
export const contentType = 'image/png'

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#2c2f29',
          borderRadius: '9px',
          border: '1px solid rgba(255, 255, 255, 0.22)',
        }}
      >
        <div
          style={{
            width: '20px',
            height: '20px',
            borderRadius: '9999px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'linear-gradient(135deg, #e3fbb0 0%, #8ef0d6 45%, #3cc4b4 100%)',
          }}
        >
          <div
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '9999px',
              backgroundColor: '#1d3a35',
            }}
          />
        </div>
      </div>
    ),
    {
      ...size,
    }
  )
}
