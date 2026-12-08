import { useEffect } from 'react';
import { useRoute } from './router';
import { StudentProvider } from './state/student';
import { NotificationDemo } from './pages/student/NotificationDemo';
import { Channels } from './pages/student/Channels';
import { Campaign } from './pages/student/Campaign';
import { InsightPage } from './pages/student/InsightPage';
import { ShiftPage } from './pages/student/ShiftPage';
import { ReviewPage } from './pages/student/ReviewPage';
import { ResultPage } from './pages/student/ResultPage';
import { Gate } from './pages/research/Gate';
import { ResearchHome } from './pages/research/ResearchHome';
import { SessionRunner } from './pages/research/SessionRunner';
import { Dashboard } from './pages/research/Dashboard';

const TITLES: Record<string, string> = {
  '/': 'Melding',
  '/kanalen': 'Campagnekanalen',
  '/campagne': 'Even terugschakelen',
  '/inzicht': 'Inzicht',
  '/schakelen': 'Schakelen',
  '/overzicht': 'Overzicht',
  '/resultaat': 'Resultaat',
};

export function App() {
  const route = useRoute();
  const { path } = route;

  useEffect(() => {
    document.title = `${TITLES[path] ?? 'Onderzoek'} · Saxion · Even terugschakelen`;
    window.scrollTo(0, 0);
  }, [path]);

  // Onderzoeksomgeving: eigen opslag, eigen shell, geen gedeelde studentstaat.
  if (path.startsWith('/onderzoek')) {
    return (
      <Gate>
        {path === '/onderzoek/sessie' ? <SessionRunner route={route} /> : path === '/onderzoek/dashboard' ? <Dashboard route={route} /> : <ResearchHome />}
      </Gate>
    );
  }

  return (
    <StudentProvider>
      {path === '/' && <NotificationDemo />}
      {path === '/kanalen' && <Channels />}
      {path === '/campagne' && <Campaign route={route} />}
      {path === '/inzicht' && <InsightPage />}
      {path === '/schakelen' && <ShiftPage />}
      {path === '/overzicht' && <ReviewPage />}
      {path === '/resultaat' && <ResultPage />}
      {!(path in TITLES) && <NotFound />}
    </StudentProvider>
  );
}

function NotFound() {
  return (
    <main id="main" className="wrap page">
      <h1>Deze pagina bestaat niet.</h1>
      <p><a href="#/campagne">Naar de opruimomgeving</a></p>
    </main>
  );
}
