/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { Layout } from './components/Layout';
import { AccessPage } from './pages/AccessPage';
import { HomePage } from './pages/HomePage';
import { OrganizerDashboardPage } from './pages/OrganizerDashboardPage';
import { OrganizerLoginPage } from './pages/OrganizerLoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { RevealPage } from './pages/RevealPage';
import { RulesPage } from './pages/RulesPage';
import type { AppRoute, ParticipantAccessResult, PublicConfig } from './types';

function routeFromHash(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  switch (hash) {
    case 'register':
      return 'register';
    case 'access':
      return 'access';
    case 'reveal':
      return 'reveal';
    case 'rules':
      return 'rules';
    case 'organizer-login':
      return 'organizer-login';
    case 'organizer':
      return 'organizer';
    default:
      return 'home';
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => routeFromHash());
  const [publicConfig, setPublicConfig] = useState<PublicConfig | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(true);

  // Security: Organizer Bearer token and verified participant assignment are held strictly
  // in React memory (never persisted to localStorage or sessionStorage).
  const [organizerToken, setOrganizerToken] = useState<string | null>(null);
  const [verifiedAccess, setVerifiedAccess] = useState<ParticipantAccessResult | null>(null);

  const refreshPublicConfig = useCallback(async () => {
    try {
      const cfg = await api.getPublicConfig();
      setPublicConfig(cfg);
    } catch (err) {
      console.error('Failed to load event configuration:', err);
    } finally {
      setLoadingConfig(false);
    }
  }, []);

  useEffect(() => {
    refreshPublicConfig();
  }, [refreshPublicConfig]);

  useEffect(() => {
    function handleHashChange() {
      setRoute(routeFromHash());
    }
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    setRoute(next);
    const targetHash = next === 'home' ? '#/' : `#/${next}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  function handleOrganizerAuthenticated(token: string) {
    setOrganizerToken(token);
    navigate('organizer');
  }

  function handleOrganizerLogout() {
    setOrganizerToken(null);
    navigate('organizer-login');
  }

  function renderPage() {
    switch (route) {
      case 'home':
        return (
          <HomePage
            publicConfig={publicConfig}
            loading={loadingConfig}
            onNavigate={navigate}
          />
        );
      case 'register':
        return (
          <RegisterPage
            publicConfig={publicConfig}
            onRegistered={refreshPublicConfig}
            onNavigate={navigate}
          />
        );
      case 'access':
        return (
          <AccessPage
            publicConfig={publicConfig}
            verifiedAccess={verifiedAccess}
            onVerified={(res) => setVerifiedAccess(res)}
            onNavigate={navigate}
          />
        );
      case 'reveal':
        return (
          <RevealPage
            verifiedAccess={verifiedAccess}
            onClearSession={() => setVerifiedAccess(null)}
            onNavigate={navigate}
          />
        );
      case 'rules':
        return <RulesPage publicConfig={publicConfig} onNavigate={navigate} />;
      case 'organizer-login':
        return organizerToken ? (
          <OrganizerDashboardPage
            token={organizerToken}
            onLogout={handleOrganizerLogout}
            onPublicDataChanged={refreshPublicConfig}
          />
        ) : (
          <OrganizerLoginPage onAuthenticated={handleOrganizerAuthenticated} />
        );
      case 'organizer':
        return organizerToken ? (
          <OrganizerDashboardPage
            token={organizerToken}
            onLogout={handleOrganizerLogout}
            onPublicDataChanged={refreshPublicConfig}
          />
        ) : (
          <OrganizerLoginPage onAuthenticated={handleOrganizerAuthenticated} />
        );
    }
  }

  return (
    <Layout route={route} onNavigate={navigate} publicConfig={publicConfig}>
      {renderPage()}
    </Layout>
  );
}
