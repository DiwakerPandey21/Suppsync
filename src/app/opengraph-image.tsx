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
          backgroundColor: '#F6F1E5',
          padding: '56px',
          fontFamily: 'ui-sans-serif, system-ui, -apple-system, sans-serif',
          color: '#2D4B3A',
        }}
      >
        {/* Left Editorial Column */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: '62%',
            paddingRight: '36px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                marginBottom: '28px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  backgroundColor: '#2D4B3A',
                  marginRight: '14px',
                }}
              >
                <div
                  style={{
                    width: '20px',
                    height: '20px',
                    borderRadius: '9999px',
                    backgroundColor: '#E4EBE0',
                    border: '4px solid #9A3422',
                  }}
                />
              </div>
              <div
                style={{
                  display: 'flex',
                  fontSize: '34px',
                  fontWeight: 900,
                  letterSpacing: '-0.03em',
                }}
              >
                <span style={{ color: '#2D4B3A' }}>Supp</span>
                <span style={{ color: '#7D2A1B' }}>Sync</span>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignSelf: 'flex-start',
                backgroundColor: '#E4EBE0',
                border: '1px solid #445642',
                borderRadius: '9999px',
                padding: '8px 18px',
                fontSize: '18px',
                fontWeight: 700,
                color: '#445642',
                marginBottom: '22px',
              }}
            >
              Supplement &amp; Biomarker Tracker
            </div>

            <div
              style={{
                fontSize: '48px',
                fontWeight: 900,
                lineHeight: 1.12,
                letterSpacing: '-0.03em',
                color: '#2D4B3A',
                marginBottom: '20px',
              }}
            >
              Daily protocols, dosing schedules, and lab markers in one place.
            </div>

            <div
              style={{
                fontSize: '22px',
                lineHeight: 1.45,
                color: '#4A5D4D',
              }}
            >
              24-hour Day Dial, 28-day adherence heatmap, reference range tracking, and CSV data export.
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
                backgroundColor: '#FCF9F2',
                border: '1px solid #2D4B3A',
                borderRadius: '9999px',
                padding: '8px 16px',
                fontSize: '16px',
                fontWeight: 700,
                color: '#2D4B3A',
                marginRight: '12px',
              }}
            >
              24h Day Dial
            </div>
            <div
              style={{
                backgroundColor: '#FCF9F2',
                border: '1px solid #445642',
                borderRadius: '9999px',
                padding: '8px 16px',
                fontSize: '16px',
                fontWeight: 700,
                color: '#445642',
                marginRight: '12px',
              }}
            >
              Lab Reference Ranges
            </div>
            <div
              style={{
                backgroundColor: '#FCF9F2',
                border: '1px solid #7D2A1B',
                borderRadius: '9999px',
                padding: '8px 16px',
                fontSize: '16px',
                fontWeight: 700,
                color: '#7D2A1B',
              }}
            >
              Interactive Demo
            </div>
          </div>
        </div>

        {/* Right Wine Summary Card */}
        <div
          style={{
            width: '38%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            backgroundColor: '#2D4B3A',
            borderRadius: '28px',
            padding: '32px',
            color: '#F6F1E5',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div
              style={{
                fontSize: '16px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: '#D5DFCE',
                marginBottom: '8px',
              }}
            >
              24-Hour Protocol
            </div>
            <div
              style={{
                fontSize: '56px',
                fontWeight: 900,
                lineHeight: 1,
                color: '#F6F1E5',
                marginBottom: '6px',
              }}
            >
              88%
            </div>
            <div
              style={{
                fontSize: '18px',
                color: '#E4EBE0',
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
              { label: 'Morning', value: '3/3', color: '#E4EBE0' },
              { label: 'Afternoon', value: '2/2', color: '#E4EBE0' },
              { label: 'Evening', value: '2/2', color: '#D5DFCE' },
              { label: 'Night', value: '0/1', color: '#D5DFCE' },
            ].map((row) => (
              <div
                key={row.label}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: '#20372A',
                  borderRadius: '14px',
                  padding: '12px 16px',
                  marginTop: '10px',
                }}
              >
                <span
                  style={{
                    fontSize: '18px',
                    fontWeight: 700,
                    color: '#F6F1E5',
                  }}
                >
                  {row.label}
                </span>
                <span
                  style={{
                    fontSize: '18px',
                    fontWeight: 800,
                    color: row.color,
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
