import React, { Component, Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './contexts/ToastContext';
import { VoiceProvider } from './contexts/VoiceContext';
import { LandingPage } from './pages/LandingPage';
import { voiceEngine } from './services/voiceEngine';

const ReadingPage = lazy(() =>
  import('./pages/ReadingPage').then((m) => ({ default: m.ReadingPage }))
);
const SpeakingPage = lazy(() =>
  import('./pages/SpeakingPage').then((m) => ({ default: m.SpeakingPage }))
);
const WritingPage = lazy(() =>
  import('./pages/WritingPage').then((m) => ({ default: m.WritingPage }))
);
const CollocationPage = lazy(() =>
  import('./pages/CollocationPage').then((m) => ({ default: m.CollocationPage }))
);

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error: Error) {
    console.error('IELTS Snap ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'grid',
            placeItems: 'center',
            padding: 24,
            textAlign: 'center',
          }}
        >
          <div className="glass-panel" style={{ padding: 28, maxWidth: 440, borderRadius: 24 }}>
            <h2 style={{ marginBottom: 8 }}>Something went wrong</h2>
            <p className="muted-text" style={{ marginBottom: 16 }}>
              {this.state.message}
            </p>
            <button
              type="button"
              className="glass-btn btn-primary"
              onClick={() => window.location.assign('/')}
            >
              Return Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const RouteSideEffects: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    voiceEngine.stop();
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
};

const PageFallback: React.FC = () => (
  <div
    style={{
      minHeight: '100vh',
      display: 'grid',
      placeItems: 'center',
      color: 'var(--text-secondary)',
      fontSize: 14,
    }}
  >
    Loading…
  </div>
);

export const App: React.FC = () => {
  return (
    <AppErrorBoundary>
      <ThemeProvider>
        <VoiceProvider>
          <ToastProvider>
            <BrowserRouter>
              <RouteSideEffects />
              <Suspense fallback={<PageFallback />}>
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/index.html" element={<Navigate to="/" replace />} />

                  <Route path="/reading" element={<ReadingPage />} />
                  <Route path="/reading.html" element={<Navigate to="/reading" replace />} />

                  <Route path="/speaking" element={<SpeakingPage />} />
                  <Route path="/speaking.html" element={<Navigate to="/speaking" replace />} />

                  <Route path="/writing" element={<WritingPage />} />
                  <Route path="/writing.html" element={<Navigate to="/writing" replace />} />

                  <Route path="/collocation" element={<CollocationPage />} />
                  <Route path="/collocation.html" element={<Navigate to="/collocation" replace />} />

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </ToastProvider>
        </VoiceProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  );
};

export default App;
