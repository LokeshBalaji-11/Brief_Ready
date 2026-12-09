import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { TopBar } from '@/components/layout/TopBar';
import { MotionShell } from '@/components/shared/MotionShell';
import { ToastHost } from '@/components/shared/Toast';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ClientFormPage } from '@/pages/ClientFormPage';
import { LandingPage } from '@/pages/LandingPage';
import { PrivacyPage } from '@/pages/PrivacyPage';
import { TrustPage } from '@/pages/TrustPage';
import { WorkspacePage } from '@/pages/WorkspacePage';
import { AnalysisProvider } from '@/store/analysisStore';
import { ThemeProvider } from '@/store/themeStore';
import { InitialLoader } from '@/components/shared/InitialLoader';

export function App() {
  return (
    <ThemeProvider>
      <AnalysisProvider>
        <MotionShell>
          <TooltipProvider delayDuration={250}>
            <ToastHost>
              <BrowserRouter>
                <div className="min-h-screen bg-canvas text-ink-primary">
                  <InitialLoader />
                  <TopBar />
                  <main id="main-content" tabIndex={-1} className="outline-none">
                    <Routes>
                      <Route path="/" element={<LandingPage />} />
                      <Route path="/workspace" element={<WorkspacePage />} />
                      <Route path="/trust" element={<TrustPage />} />
                      <Route path="/privacy" element={<PrivacyPage />} />
                      <Route path="/client-form" element={<ClientFormPage />} />
                    </Routes>
                  </main>
                </div>
              </BrowserRouter>
            </ToastHost>
          </TooltipProvider>
        </MotionShell>
      </AnalysisProvider>
    </ThemeProvider>
  );
}

export default App;
