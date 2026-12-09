/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppShell } from './components/AppShell';
import { AppProvider, useApp } from './context/AppContext';
import { AddClientPage } from './pages/AddClientPage';
import { AddContractPage } from './pages/AddContractPage';
import { BordereauDetailPage } from './pages/BordereauDetailPage';
import { BordereauxListPage } from './pages/BordereauxListPage';
import { ClaimDetailPage } from './pages/ClaimDetailPage';
import { ClaimsListPage } from './pages/ClaimsListPage';
import { ClientDetailPage } from './pages/ClientDetailPage';
import { ClientsListPage } from './pages/ClientsListPage';
import { ContractsListPage } from './pages/ContractsListPage';
import { CurrentAccountDetailPage } from './pages/CurrentAccountDetailPage';
import { CurrentAccountReconciliationPage } from './pages/CurrentAccountReconciliationPage';
import { CurrentAccountsListPage } from './pages/CurrentAccountsListPage';
import { DashboardPage } from './pages/DashboardPage';
import { DeclareClaimPage } from './pages/DeclareClaimPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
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
      case 'current-account-reconciliation':
        return <CurrentAccountReconciliationPage />;
      case 'bordereaux':
        return <BordereauxListPage />;
      case 'bordereau-detail':
        return <BordereauDetailPage />;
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

export default function App() {
  return (
    <AppProvider>
      <PageRouter />
    </AppProvider>
  );
}
