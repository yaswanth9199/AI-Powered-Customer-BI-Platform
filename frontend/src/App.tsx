import { useEffect, useState } from 'react';
import { api } from './api';
import AiCopilotDrawer from './components/AiCopilotDrawer';
import Layout from './components/Layout';
import ActionsPage from './pages/ActionsPage';
import ChurnPage from './pages/ChurnPage';
import CustomersPage from './pages/CustomersPage';
import DataHubPage from './pages/DataHubPage';
import ForecastingPage from './pages/ForecastingPage';
import OverviewPage from './pages/OverviewPage';
import PersonalizationPage from './pages/PersonalizationPage';
import ReviewsPage from './pages/ReviewsPage';
import SalesPage from './pages/SalesPage';
import { PageId } from './types';

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('overview');
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [recCustomerId, setRecCustomerId] = useState<string | null>(null);
  const [pendingActions, setPendingActions] = useState(0);
  const [stockoutCount, setStockoutCount] = useState(0);

  useEffect(() => {
    api.getOverview().then((d) => {
      setPendingActions(d.kpis?.pending_actions ?? 0);
      setStockoutCount(d.kpis?.stockout_risk_skus ?? 0);
    }).catch(() => {});
  }, []);

  const openCustomerRec = (customerId: string) => {
    setRecCustomerId(customerId);
    setActivePage('personalization');
  };

  return (
    <>
      <Layout
        activePage={activePage}
        onSelectPage={setActivePage}
        onOpenCopilot={() => setCopilotOpen(true)}
        pendingActions={pendingActions}
        stockoutCount={stockoutCount}
      >
        {activePage === 'overview' && (
          <OverviewPage onNavigate={setActivePage} onOpenCopilot={() => setCopilotOpen(true)} />
        )}
        {activePage === 'sales' && <SalesPage />}
        {activePage === 'customers' && <CustomersPage onSelectCustomerForRec={openCustomerRec} />}
        {activePage === 'churn' && <ChurnPage onSelectCustomerForRec={openCustomerRec} />}
        {activePage === 'forecasting' && <ForecastingPage />}
        {activePage === 'reviews' && <ReviewsPage />}
        {activePage === 'personalization' && <PersonalizationPage initialCustomerId={recCustomerId} />}
        {activePage === 'actions' && <ActionsPage onCountChange={setPendingActions} />}
        {activePage === 'datahub' && <DataHubPage />}
      </Layout>

      <AiCopilotDrawer open={copilotOpen} onClose={() => setCopilotOpen(false)} />
    </>
  );
}
