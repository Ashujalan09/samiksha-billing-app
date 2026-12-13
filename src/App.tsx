import React, { useState } from 'react';
import { BillingProvider, useBilling } from './context/BillingContext';
import type { TabId } from './types/billing';
import { LoginPage } from './components/LoginPage';
import { Layout } from './components/Layout';
import { InvoiceModal } from './components/InvoiceModal';
import { LabelModals } from './components/LabelModals';
import { DashboardPage } from './pages/DashboardPage';
import { MonthlyDashboardPage } from './pages/MonthlyDashboardPage';
import { SalesBillingPage } from './pages/SalesBillingPage';
import { ReceivablesPage } from './pages/ReceivablesPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { StockPricesPage } from './pages/StockPricesPage';
import { CustomersPage } from './pages/CustomersPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { AllTransactionsPage, BookPage } from './pages/BookPages';
import { LoansPage } from './pages/LoansPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { PlannerPage } from './pages/PlannerPage';
import { ReportsPage } from './pages/ReportsPage';
import { FormulasPage } from './pages/FormulasPage';

const AppShell: React.FC = () => {
  const { user, authLoading, loading, isPinVerified } = useBilling();
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-sm font-semibold text-slate-300">
        Checking session...
      </div>
    );
  }

  const hasAccess = Boolean(user || isPinVerified);

  if (!hasAccess) {
    return <LoginPage />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm font-semibold text-slate-600">
        Loading Samiksha Billing App V 2026...
      </div>
    );
  }

  return (
    <>
      <Layout activeTab={activeTab} onTabChange={setActiveTab}>
        {activeTab === 'dashboard' && <DashboardPage onNavigate={setActiveTab} />}
        {activeTab === 'monthly' && <MonthlyDashboardPage />}
        {activeTab === 'sales' && <SalesBillingPage />}
        {activeTab === 'receivables' && (
          <ReceivablesPage onGoToSales={() => setActiveTab('sales')} />
        )}
        {activeTab === 'purchases' && <PurchasesPage />}
        {activeTab === 'pricing' && <StockPricesPage />}
        {activeTab === 'customers' && <CustomersPage onNavigate={setActiveTab} />}
        {activeTab === 'suppliers' && <SuppliersPage onNavigate={setActiveTab} />}
        {activeTab === 'cashbook' && <BookPage mode="cash" />}
        {activeTab === 'bankbook' && <BookPage mode="bank" />}
        {activeTab === 'cashbank' && <AllTransactionsPage />}
        {activeTab === 'loans' && <LoansPage />}
        {activeTab === 'expenses' && <ExpensesPage />}
        {activeTab === 'planner' && <PlannerPage />}
        {activeTab === 'reports' && <ReportsPage />}
        {activeTab === 'formulas' && <FormulasPage />}
      </Layout>

      <InvoiceModal />
      <LabelModals />
    </>
  );
};

export function App() {
  return (
    <BillingProvider>
      <AppShell />
    </BillingProvider>
  );
}

export default App;
