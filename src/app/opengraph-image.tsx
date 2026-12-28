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
          backgroundColor: '#F8ECE1',
          padding: '56px',
          fontFamily: 'ui-sans-serif, system-ui, -apple-system, sans-serif',
          color: '#7B1928',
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
                  backgroundColor: '#7B1928',
                  marginRight: '14px',
                }}
              >
                <div
                  style={{
                    width: '20px',
                    height: '20px',
                    borderRadius: '9999px',
                    backgroundColor: '#E5F9FC',
                    border: '4px solid #CF2D20',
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
                <span style={{ color: '#7B1928' }}>Supp</span>
                <span style={{ color: '#A82117' }}>Sync</span>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignSelf: 'flex-start',
                backgroundColor: '#E5F9FC',
                border: '1px solid #1B6B78',
                borderRadius: '9999px',
                padding: '8px 18px',
                fontSize: '18px',
                fontWeight: 700,
                color: '#1B6B78',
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
                color: '#7B1928',
                marginBottom: '20px',
              }}
            >
              Daily protocols, dosing schedules, and lab markers in one place.
            </div>

            <div
              style={{
                fontSize: '22px',
                lineHeight: 1.45,
                color: '#8B313C',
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
                backgroundColor: '#FBF5EE',
                border: '1px solid #7B1928',
                borderRadius: '9999px',
                padding: '8px 16px',
                fontSize: '16px',
                fontWeight: 700,
                color: '#7B1928',
                marginRight: '12px',
              }}
            >
              24h Day Dial
            </div>
            <div
              style={{
                backgroundColor: '#FBF5EE',
                border: '1px solid #1B6B78',
                borderRadius: '9999px',
                padding: '8px 16px',
                fontSize: '16px',
                fontWeight: 700,
                color: '#1B6B78',
                marginRight: '12px',
              }}
            >
              Lab Reference Ranges
            </div>
            <div
              style={{
                backgroundColor: '#FBF5EE',
                border: '1px solid #A82117',
                borderRadius: '9999px',
                padding: '8px 16px',
                fontSize: '16px',
                fontWeight: 700,
                color: '#A82117',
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
            backgroundColor: '#7B1928',
            borderRadius: '28px',
            padding: '32px',
            color: '#F8ECE1',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div
              style={{
                fontSize: '16px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: '#E7BCAD',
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
                color: '#F8ECE1',
                marginBottom: '6px',
              }}
            >
              88%
            </div>
            <div
              style={{
                fontSize: '18px',
                color: '#E5F9FC',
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
              { label: 'Morning', value: '3/3', color: '#E5F9FC' },
              { label: 'Afternoon', value: '2/2', color: '#E5F9FC' },
              { label: 'Evening', value: '2/2', color: '#E7BCAD' },
              { label: 'Night', value: '0/1', color: '#E7BCAD' },
            ].map((row) => (
              <div
                key={row.label}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: '#54101B',
                  borderRadius: '14px',
                  padding: '12px 16px',
                  marginTop: '10px',
                }}
              >
                <span
                  style={{
                    fontSize: '18px',
                    fontWeight: 700,
                    color: '#F8ECE1',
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
