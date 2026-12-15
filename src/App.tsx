import { useEffect } from 'react';
import { useRoute } from './router';
import { StudentProvider } from './state/student';
import { Start } from './pages/student/Start';
import { Swipe } from './pages/student/Swipe';
import { Summary } from './pages/student/Summary';
import { Cleanup } from './pages/student/Cleanup';
import { Plan } from './pages/student/Plan';
import { Thanks } from './pages/student/Thanks';
import { NotificationDemo } from './pages/student/NotificationDemo';
import { Channels } from './pages/student/Channels';
import { Gate } from './pages/research/Gate';
import { ResearchHome } from './pages/research/ResearchHome';
import { SessionRunner } from './pages/research/SessionRunner';
import { Dashboard } from './pages/research/Dashboard';
import { Shell } from './components/Shell';
import { LiveProvider, useLive } from './state/live';
import { Connect } from './pages/student/Connect';
import { ConfirmDelete } from './pages/student/ConfirmDelete';
import { LocalPick } from './pages/student/LocalPick';
import type { ReactNode } from 'react';

/** Studentflow: Start → Swipen → Samenvatting → OneDrive → Plannen → Klaar. */
const TITLES: Record<string, string> = {
  '/': 'Start',
  '/campagne': 'Start',
  '/swipen': 'Swipen',
  '/samenvatting': 'Samenvatting',
  '/opruimen': 'Verwijderen in OneDrive',
  '/eigen-onedrive': 'Eigen OneDrive',
  '/eigen-map': 'Eigen map',
  '/bevestigen': 'Bevestigen',
  '/plannen': 'Plannen',
  '/klaar': 'Klaar',
  '/melding': 'Melding (demo)',
  '/kanalen': 'Campagnekanalen',
};

export function App() {
  const route = useRoute();
  const { path } = route;

  useEffect(() => {
    document.title = `${TITLES[path] ?? 'Onderzoek'} · Saxion Opruimen`;
    window.scrollTo(0, 0);
  }, [path]);

  if (path.startsWith('/onderzoek')) {
    return (
      <Gate>
        {path === '/onderzoek/sessie' ? <SessionRunner route={route} /> : path === '/onderzoek/dashboard' ? <Dashboard route={route} /> : <ResearchHome />}
      </Gate>
    );
  }

  return (
    <LiveProvider>
      <StudentForMode>
      {(path === '/' || path === '/campagne') && <Start route={route} />}
      {path === '/swipen' && <Swipe />}
      {path === '/samenvatting' && <Summary />}
      {path === '/opruimen' && <Cleanup />}
      {path === '/plannen' && <Plan />}
      {path === '/klaar' && <Thanks />}
      {path === '/melding' && <NotificationDemo />}
      {path === '/kanalen' && <Channels />}
      {path === '/eigen-onedrive' && <Connect />}
      {path === '/eigen-map' && <LocalPick />}
      {path === '/bevestigen' && <ConfirmDelete />}
      {!(path in TITLES) && (
        <Shell>
          <section className="panel">
            <h1>Deze pagina bestaat niet.</h1>
            <a className="btn btn--primary" href="#/">Naar start</a>
          </section>
        </Shell>
      )}
      </StudentForMode>
    </LiveProvider>
  );
}

/** Wisselen tussen demo en eigen OneDrive = een verse studentstaat (andere opslag, andere bestanden). */
function StudentForMode({ children }: { children: ReactNode }) {
  const { mode } = useLive();
  return <StudentProvider key={mode}>{children}</StudentProvider>;
}
