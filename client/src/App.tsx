import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from './state/ThemeContext';
import { ToastProvider } from './state/ToastContext';
import { FocusProvider } from './state/FocusContext';
import { AppShell } from './components/layout/AppShell';
import { TodayPage } from './pages/TodayPage';
import { InboxPage } from './pages/InboxPage';
import { UpcomingPage } from './pages/UpcomingPage';
import { AllTasksPage } from './pages/AllTasksPage';
import { ProjectPage } from './pages/ProjectPage';
import { NotesPage } from './pages/NotesPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
    },
  },
});

const Router = import.meta.env.VITE_DEMO_MODE === 'true' ? HashRouter : BrowserRouter;

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <FocusProvider>
            <Router>
              <Routes>
                <Route element={<AppShell />}>
                  <Route index element={<Navigate to="/today" replace />} />
                  <Route path="/today" element={<TodayPage />} />
                  <Route path="/inbox" element={<InboxPage />} />
                  <Route path="/upcoming" element={<UpcomingPage />} />
                  <Route path="/tasks" element={<AllTasksPage />} />
                  <Route path="/projects/:projectId" element={<ProjectPage />} />
                  <Route path="/notes" element={<NotesPage />} />
                  <Route path="/notes/:noteId" element={<NotesPage />} />
                  <Route path="/analytics" element={<AnalyticsPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="*" element={<Navigate to="/today" replace />} />
                </Route>
              </Routes>
            </Router>
          </FocusProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
