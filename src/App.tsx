import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { Toaster } from 'sonner';
import { ThemeProvider, useTheme } from '@/context/theme-context';
import { AuthProvider } from '@/context/auth-context';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppShell } from '@/layouts/AppShell';
import { AlbumsPage } from '@/pages/AlbumsPage';
import { AlbumEditorPage } from '@/pages/AlbumEditorPage';
import { OpenApiPage } from '@/pages/OpenApiPage';

function ThemedToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme} richColors position="top-center" />;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <TooltipProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route element={<AppShell />}>
                  <Route index element={<Navigate to="/albums" replace />} />
                  <Route path="/albums" element={<AlbumsPage />} />
                  <Route
                    path="/albums/new"
                    element={<AlbumEditorPage mode="create" />}
                  />
                  <Route
                    path="/albums/:albumId"
                    element={<AlbumEditorPage mode="edit" />}
                  />
                  <Route path="/open-api" element={<OpenApiPage />} />
                  <Route path="*" element={<Navigate to="/albums" replace />} />
                </Route>
              </Routes>
            </BrowserRouter>
            <ThemedToaster />
          </AuthProvider>
        </TooltipProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
