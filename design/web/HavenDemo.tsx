'use client';
// Layout example with sample data: the reference arrangement, filled with SuppSync content.
import { ReactNode, useState } from 'react';
import { ArcDial, Card, GradientTile, HavenShell, NavRail, PillSlider, PillTabs, ScenePill, Toggle, Window } from './haven';

const I = (d: string): ReactNode => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
const sun = 'M10 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4';
const tabs = [
  { id: 'all', label: 'All day', icon: I('M10 16.5S3 12.4 3 7.6A3.6 3.6 0 0 1 10 6a3.6 3.6 0 0 1 7 1.6c0 4.8-7 8.9-7 8.9z') },
  { id: 'am', label: 'Morning', icon: I(sun) },
  { id: 'pm', label: 'Afternoon', icon: I('M3 14h14M6 14a4 4 0 0 1 8 0M10 4v3M4 8l2 2M16 8l-2 2') },
  { id: 'eve', label: 'Evening', icon: I('M3 14h14M6 14a4 4 0 0 1 8 0M5 17h10') },
  { id: 'night', label: 'Night', icon: I('M16 12.5A7 7 0 0 1 7.5 4a7 7 0 1 0 8.5 8.5z') },
];
const rail = [
  { id: 'home', label: 'Home', icon: I('M3 9l7-6 7 6v8h-4.5v-5h-5v5H3z') },
  { id: 'library', label: 'Library', icon: I('M4.5 11.5l7-7a3 3 0 0 1 4 4l-7 7a3 3 0 0 1-4-4zM8 8l4 4') },
  { id: 'goals', label: 'Goals', icon: I('M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14M10 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6') },
  { id: 'labs', label: 'Labs', icon: I('M2.5 10h3l2-5 4 10 2-5h4') },
  { id: 'profile', label: 'Profile', icon: I('M10 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6M4 17c0-3 2.5-5 6-5s6 2 6 5') },
];

export default function HavenDemo({ roomImage }: { roomImage?: string }) {
  const [tab, setTab] = useState('eve');
  const [page, setPage] = useState('home');
  const [omega, setOmega] = useState(true);
  const [whey, setWhey] = useState(false);
  const [energy, setEnergy] = useState(7);
  const [toast, setToast] = useState<string | null>(null);
  const say = (m: string) => { setToast(m); window.setTimeout(() => setToast(null), 2400); };
  const taken = 10 + Number(omega) + Number(whey);

  return (
    <HavenShell
      roomImage={roomImage}
      toast={toast}
      tabs={<PillTabs label="Time of day" items={tabs} value={tab} onChange={setTab} />}
      rail={<NavRail items={rail} value={page} onSelect={setPage} />}
    >
      <Window>
        <div className="hv-grid">
          <div className="hv-col">
            <Card>
              <div style={{ height: 228, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <span className="hv-chip">Next dose</span>
                <div><div className="hv-title" style={{ fontSize: 26 }}>Magnesium glycinate</div><div className="hv-label">400 mg at 9:00 PM. Sample data.</div></div>
              </div>
            </Card>
            <div className="hv-split">
              <div className="hv-col">
                <ScenePill icon={I(sun)} title="Morning stack" subtitle="Routine" playLabel="Start routine" onPlay={() => say('Routine started')} />
                <Card index={3}>
                  <div style={{ height: 180, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 14 }}>
                    <div><div className="hv-title">Whey protein</div><div className="hv-label">1 scoop, post-workout</div></div>
                    <Toggle label="Whey protein taken" checked={whey} onChange={(v) => { setWhey(v); say(v ? 'Whey protein logged' : 'Log removed'); }} />
                  </div>
                </Card>
              </div>
              <div className="hv-col">
                <GradientTile on={omega} index={4}>
                  <div className="hv-row"><span className="hv-chip">Omega-3</span><b style={{ fontSize: 13.5 }}>{omega ? 'Taken' : 'Due'}</b></div>
                  <div>
                    <div className="hv-title">Omega-3 EPA/DHA</div><div className="hv-label" style={{ marginBottom: 14 }}>2 g, morning</div>
                    <Toggle label="Omega-3 taken" checked={omega} onChange={(v) => { setOmega(v); say(v ? 'Omega-3 logged' : 'Log removed'); }} />
                  </div>
                </GradientTile>
                <PillSlider name="Energy" value={energy} onChange={setEnergy} />
              </div>
            </div>
          </div>
          <div className="hv-col">
            <ArcDial title={`Today · ${Math.round((taken / 16) * 100)}%`} status="On track" fraction={taken / 16} value={`${taken}/16`} caption="Doses taken"
              actionLabel="Log next dose" actionIcon={I('M4 10.5l4 4 8-9')} onAction={() => say('Next dose logged')} />
            <Card index={5}>
              <div style={{ minHeight: 140, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                <span className="hv-chip">Stack coach</span>
                <div><div className="hv-title" style={{ fontSize: 22 }}>Ask about your timing</div><div className="hv-label">Tracking help, not medical advice.</div></div>
              </div>
            </Card>
          </div>
        </div>
      </Window>
    </HavenShell>
  );
}
