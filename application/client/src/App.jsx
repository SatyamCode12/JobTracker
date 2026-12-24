import React, { useState, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './hooks/useToast';
import { NotificationProvider, useNotifications } from './hooks/useNotifications';
import { useTheme } from './hooks/useTheme';
import { AppShell } from './components/layout/AppShell';
import { QuickAddModal } from './components/modals/QuickAddModal';
import { ApplicationFormModal } from './components/modals/ApplicationFormModal';
import { WishlistFormModal } from './components/modals/WishlistFormModal';
import { ResumeUploadModal } from './components/modals/ResumeUploadModal';
import { FollowUpModal } from './components/modals/FollowUpModal';
import { ApplicationDetailModal } from './components/modals/ApplicationDetailModal';

import { DashboardPage } from './pages/DashboardPage';
import { ApplicationsPage } from './pages/ApplicationsPage';
import { WishlistPage } from './pages/WishlistPage';
import { CalendarPage } from './pages/CalendarPage';
import { ResumesPage } from './pages/ResumesPage';
import { OffersPage } from './pages/OffersPage';
import { RejectionsPage } from './pages/RejectionsPage';
import { TrashPage } from './pages/TrashPage';
import { SettingsPage } from './pages/SettingsPage';

function AppWorkspace() {
  const { theme, setTheme } = useTheme();
  const { refresh: refreshNotifications } = useNotifications();
  const [refreshKey, setRefreshKey] = useState(0);

  // Global Quick Add & detail modal orchestration
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [newAppOpen, setNewAppOpen] = useState(false);
  const [editAppTarget, setEditAppTarget] = useState(null);
  const [newWishlistOpen, setNewWishlistOpen] = useState(false);
  const [newResumeOpen, setNewResumeOpen] = useState(false);
  const [newFollowUpOpen, setNewFollowUpOpen] = useState(false);

  const [detailAppId, setDetailAppId] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const bumpRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
    refreshNotifications();
  }, [refreshNotifications]);

  const handleQuickAddSelect = (type) => {
    if (type === 'application') {
      setEditAppTarget(null);
      setNewAppOpen(true);
    } else if (type === 'wishlist') {
      setNewWishlistOpen(true);
    } else if (type === 'resume') {
      setNewResumeOpen(true);
    } else if (type === 'follow_up') {
      setNewFollowUpOpen(true);
    }
  };

  const handleOpenApplication = (id) => {
    setDetailAppId(id);
    setDetailOpen(true);
  };

  return (
    <>
      <AppShell
        onQuickAdd={() => setQuickAddOpen(true)}
        onOpenApplication={handleOpenApplication}
      >
        <Routes>
          <Route
            path="/"
            element={
              <DashboardPage
                refreshKey={refreshKey}
                onQuickAdd={() => setQuickAddOpen(true)}
                onOpenApplication={handleOpenApplication}
              />
            }
          />
          <Route
            path="/applications"
            element={
              <ApplicationsPage
                refreshKey={refreshKey}
                onOpenApplication={handleOpenApplication}
                onDataChanged={bumpRefresh}
              />
            }
          />
          <Route
            path="/wishlist"
            element={
              <WishlistPage
                refreshKey={refreshKey}
                onOpenApplication={handleOpenApplication}
                onDataChanged={bumpRefresh}
              />
            }
          />
          <Route
            path="/calendar"
            element={
              <CalendarPage
                refreshKey={refreshKey}
                onOpenApplication={handleOpenApplication}
                onDataChanged={bumpRefresh}
              />
            }
          />
          <Route
            path="/resumes"
            element={<ResumesPage refreshKey={refreshKey} onDataChanged={bumpRefresh} />}
          />
          <Route
            path="/offers"
            element={
              <OffersPage
                refreshKey={refreshKey}
                onOpenApplication={handleOpenApplication}
                onDataChanged={bumpRefresh}
              />
            }
          />
          <Route
            path="/rejections"
            element={
              <RejectionsPage
                refreshKey={refreshKey}
                onOpenApplication={handleOpenApplication}
                onDataChanged={bumpRefresh}
              />
            }
          />
          <Route
            path="/trash"
            element={<TrashPage refreshKey={refreshKey} onDataChanged={bumpRefresh} />}
          />
          <Route
            path="/settings"
            element={
              <SettingsPage
                theme={theme}
                onThemeChange={setTheme}
                onDataChanged={bumpRefresh}
              />
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>

      <QuickAddModal
        open={quickAddOpen}
        onOpenChange={setQuickAddOpen}
        onSelect={handleQuickAddSelect}
      />

      <ApplicationFormModal
        open={newAppOpen}
        onOpenChange={setNewAppOpen}
        initialData={editAppTarget}
        onSaved={bumpRefresh}
      />

      <WishlistFormModal
        open={newWishlistOpen}
        onOpenChange={setNewWishlistOpen}
        onSaved={bumpRefresh}
      />

      <ResumeUploadModal
        open={newResumeOpen}
        onOpenChange={setNewResumeOpen}
        onSaved={bumpRefresh}
      />

      <FollowUpModal
        open={newFollowUpOpen}
        onOpenChange={setNewFollowUpOpen}
        onSaved={bumpRefresh}
      />

      <ApplicationDetailModal
        open={detailOpen}
        onOpenChange={setDetailOpen}
        applicationId={detailAppId}
        onEdit={(app) => {
          setEditAppTarget(app);
          setNewAppOpen(true);
        }}
        onChanged={bumpRefresh}
      />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <NotificationProvider>
          <AppWorkspace />
        </NotificationProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
