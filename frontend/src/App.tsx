import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, ProtectedRoute } from '@/lib/auth';
import { ToastProvider } from '@/components/ui/Toast';
import { AppShell } from '@/components/layout/AppShell';

import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { ResourcesPage } from '@/pages/ResourcesPage';
import { ResourceDetailPage } from '@/pages/ResourceDetailPage';
import { MemoryMapPage } from '@/pages/MemoryMapPage';
import { CollectionsPage } from '@/pages/CollectionsPage';
import { CollectionDetailPage } from '@/pages/CollectionDetailPage';
import { NotesPage } from '@/pages/NotesPage';
import { RediscoverPage } from '@/pages/RediscoverPage';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { TimelinePage } from '@/pages/TimelinePage';
import { ImportExportPage } from '@/pages/ImportExportPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function ProtectedPage({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedRoute>
      <AppShell>{children}</AppShell>
    </ProtectedRoute>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              <Route path="/dashboard" element={<ProtectedPage><DashboardPage /></ProtectedPage>} />
              <Route path="/resources" element={<ProtectedPage><ResourcesPage /></ProtectedPage>} />
              <Route path="/resources/:id" element={<ProtectedPage><ResourceDetailPage /></ProtectedPage>} />
              <Route path="/map" element={<ProtectedPage><MemoryMapPage /></ProtectedPage>} />
              <Route path="/collections" element={<ProtectedPage><CollectionsPage /></ProtectedPage>} />
              <Route path="/collections/:id" element={<ProtectedPage><CollectionDetailPage /></ProtectedPage>} />
              <Route path="/notes" element={<ProtectedPage><NotesPage /></ProtectedPage>} />
              <Route path="/rediscover" element={<ProtectedPage><RediscoverPage /></ProtectedPage>} />
              <Route path="/analytics" element={<ProtectedPage><AnalyticsPage /></ProtectedPage>} />
              <Route path="/timeline" element={<ProtectedPage><TimelinePage /></ProtectedPage>} />
              <Route path="/import-export" element={<ProtectedPage><ImportExportPage /></ProtectedPage>} />
              <Route path="/settings" element={<ProtectedPage><SettingsPage /></ProtectedPage>} />

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;
