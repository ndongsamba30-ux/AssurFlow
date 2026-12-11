/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppShell } from './components/AppShell';
import { AppProvider, useApp } from './context/AppContext';
import { AddClientPage } from './pages/AddClientPage';
import { AddContractPage } from './pages/AddContractPage';
import { ClaimDetailPage } from './pages/ClaimDetailPage';
import { ClaimsListPage } from './pages/ClaimsListPage';
import { ClientDetailPage } from './pages/ClientDetailPage';
import { ClientsListPage } from './pages/ClientsListPage';
import { ContractsListPage } from './pages/ContractsListPage';
import { CurrentAccountDetailPage } from './pages/CurrentAccountDetailPage';
import { CurrentAccountsListPage } from './pages/CurrentAccountsListPage';
import { DashboardPage } from './pages/DashboardPage';
import { DataImportPage } from './pages/DataImportPage';
import { DeclareClaimPage } from './pages/DeclareClaimPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { ProductionExportPage } from './pages/ProductionExportPage';
import { RenewalsPage } from './pages/RenewalsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { UpdateClaimPage } from './pages/UpdateClaimPage';

const PageRouter: React.FC = () => {
  const { isAuthenticated, page } = useApp();

  if (page === 'landing') {
    return <LandingPage />;
  }

  if (!isAuthenticated || page === 'login') {
    return <LoginPage />;
  }

  const renderPage = () => {
    switch (page) {
      case 'dashboard':
        return <DashboardPage />;
      case 'clients':
        return <ClientsListPage />;
      case 'client-new':
        return <AddClientPage />;
      case 'client-detail':
        return <ClientDetailPage />;
      case 'contracts':
        return <ContractsListPage />;
      case 'contract-new':
        return <AddContractPage />;
      case 'renewals':
        return <RenewalsPage />;
      case 'claims':
        return <ClaimsListPage />;
      case 'claim-new':
        return <DeclareClaimPage />;
      case 'claim-detail':
        return <ClaimDetailPage />;
      case 'claim-update':
        return <UpdateClaimPage />;
      case 'current-accounts':
        return <CurrentAccountsListPage />;
      case 'current-account-detail':
        return <CurrentAccountDetailPage />;
      case 'production-export':
      case 'bordereaux':
        return <ProductionExportPage />;
      case 'data-import':
        return <DataImportPage />;
      case 'documents':
        return <DocumentsPage />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DashboardPage />;
    }
  };

  return <AppShell>{renderPage()}</AppShell>;
};

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-light-surface flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 text-center flex flex-col items-center gap-3">
            <h1 className="font-headline text-title-lg text-light-on-surface">
              Une erreur d&apos;affichage est survenue
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Rechargez la page pour restaurer l&apos;affichage normal de votre espace AssurFlow.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md"
            >
              Recharger l&apos;application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <PageRouter />
      </AppProvider>
    </AppErrorBoundary>
  );
}
