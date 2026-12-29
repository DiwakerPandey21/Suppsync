import { ImageResponse } from 'next/og'

export const alt = 'SuppSync — Track daily supplements, schedules, and lab markers'
export const size = {
  width: 1200,
  height: 630,
}
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'stretch',
          justifyContent: 'space-between',
          backgroundColor: '#2c2f29',
          backgroundImage:
            'radial-gradient(circle at 18% 24%, rgba(142, 240, 214, 0.2), transparent 48%), radial-gradient(circle at 82% 76%, rgba(60, 196, 180, 0.22), transparent 52%)',
          padding: '48px',
          fontFamily: 'ui-sans-serif, system-ui, -apple-system, sans-serif',
          color: '#ffffff',
        }}
      >
        {/* Frosted Left Column */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: '61%',
            padding: '36px',
            borderRadius: '34px',
            backgroundColor: 'rgba(255, 255, 255, 0.075)',
            border: '1px solid rgba(255, 255, 255, 0.18)',
            marginRight: '28px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                marginBottom: '26px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '48px',
                  height: '48px',
                  borderRadius: '16px',
                  background: 'linear-gradient(135deg, #e3fbb0 0%, #8ef0d6 45%, #3cc4b4 100%)',
                  marginRight: '14px',
                }}
              >
                <div
                  style={{
                    width: '18px',
                    height: '18px',
                    borderRadius: '9999px',
                    backgroundColor: '#1d3a35',
                  }}
                />
              </div>
              <div
                style={{
                  display: 'flex',
                  fontSize: '34px',
                  fontWeight: 700,
                  letterSpacing: '-0.03em',
                }}
              >
                <span style={{ color: '#ffffff' }}>Supp</span>
                <span style={{ color: '#7ee8d0' }}>Sync</span>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignSelf: 'flex-start',
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                border: '1px solid rgba(255, 255, 255, 0.18)',
                borderRadius: '9999px',
                padding: '8px 18px',
                fontSize: '18px',
                fontWeight: 600,
                color: '#8ef0d6',
                marginBottom: '22px',
              }}
            >
              Supplement &amp; Biomarker Tracker
            </div>

            <div
              style={{
                fontSize: '46px',
                fontWeight: 700,
                lineHeight: 1.14,
                letterSpacing: '-0.03em',
                color: '#ffffff',
                marginBottom: '18px',
              }}
            >
              Daily protocols, dosing schedules, and lab markers in one place.
            </div>

            <div
              style={{
                fontSize: '21px',
                lineHeight: 1.45,
                color: 'rgba(255, 255, 255, 0.82)',
              }}
            >
              Interactive Day Dial, 28-day adherence heatmap, reference range tracking, and CSV export.
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '9999px',
                padding: '8px 18px',
                fontSize: '16px',
                fontWeight: 700,
                color: '#1b1d19',
                marginRight: '12px',
              }}
            >
              Day Dial
            </div>
            <div
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.1)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                borderRadius: '9999px',
                padding: '8px 18px',
                fontSize: '16px',
                fontWeight: 600,
                color: '#ffffff',
                marginRight: '12px',
              }}
            >
              Lab Ranges
            </div>
            <div
              style={{
                backgroundColor: 'rgba(126, 232, 208, 0.16)',
                border: '1px solid rgba(126, 232, 208, 0.35)',
                borderRadius: '9999px',
                padding: '8px 18px',
                fontSize: '16px',
                fontWeight: 600,
                color: '#e3fbb0',
              }}
            >
              Interactive Demo
            </div>
          </div>
        </div>

        {/* Right Mint Glass Summary Card */}
        <div
          style={{
            width: '36%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            background: 'linear-gradient(135deg, #e3fbb0 0%, #8ef0d6 45%, #3cc4b4 100%)',
            borderRadius: '34px',
            padding: '32px',
            color: '#1d3a35',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div
              style={{
                fontSize: '16px',
                fontWeight: 700,
                letterSpacing: '0.02em',
                color: '#1d3a35',
                marginBottom: '10px',
              }}
            >
              Today&apos;s Protocol
            </div>
            <div
              style={{
                fontSize: '64px',
                fontWeight: 700,
                lineHeight: 1,
                color: '#1d3a35',
                marginBottom: '8px',
              }}
            >
              88%
            </div>
            <div
              style={{
                fontSize: '19px',
                color: '#1d3a35',
                fontWeight: 600,
              }}
            >
              7 of 8 doses logged today
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {[
              { label: 'Morning', value: '3/3' },
              { label: 'Afternoon', value: '2/2' },
              { label: 'Evening', value: '2/2' },
              { label: 'Night', value: '0/1' },
            ].map((row) => (
              <div
                key={row.label}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: 'rgba(29, 58, 53, 0.12)',
                  borderRadius: '18px',
                  padding: '12px 16px',
                  marginTop: '10px',
                }}
              >
                <span
                  style={{
                    fontSize: '18px',
                    fontWeight: 700,
                    color: '#1d3a35',
                  }}
                >
                  {row.label}
                </span>
                <span
                  style={{
                    fontSize: '18px',
                    fontWeight: 700,
                    color: '#1d3a35',
                  }}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  )
}
