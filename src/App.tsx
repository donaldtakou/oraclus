import { lazy, Suspense, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import InstallPrompt from "@/components/InstallPrompt";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import ProtectedRoute from "@/components/ProtectedRoute";
import AdminRoute from "@/components/AdminRoute";
import PageLoadBoundary from "@/components/PageLoadBoundary";
const Landing = lazy(() => import("./pages/Landing"));
const Auth = lazy(() => import("./pages/Auth"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Plans = lazy(() => import("./pages/Plans"));
const EquipmentPlans = lazy(() => import("./pages/EquipmentPlans"));
const Investments = lazy(() => import("./pages/Investments"));
const Team = lazy(() => import("./pages/Team"));
const Profile = lazy(() => import("./pages/Profile"));
const ProfileEdit = lazy(() => import("./pages/ProfileEdit"));
const ChangePassword = lazy(() => import("./pages/ChangePassword"));
const Notifications = lazy(() => import("./pages/Notifications"));
const Security = lazy(() => import("./pages/Security"));
const Help = lazy(() => import("./pages/Help"));
const Install = lazy(() => import("./pages/Install"));
const Transactions = lazy(() => import("./pages/Transactions"));
const Deposit = lazy(() => import("./pages/Deposit"));
const DepositStatus = lazy(() => import("./pages/DepositStatus"));
const Withdraw = lazy(() => import("./pages/Withdraw"));
const Positions = lazy(() => import("./pages/Positions"));
const News = lazy(() => import("./pages/News"));
const NewsArticle = lazy(() => import("./pages/NewsArticle"));
const Tasks = lazy(() => import("./pages/Tasks"));
const Redeem = lazy(() => import("./pages/Redeem"));
const Coupons = lazy(() => import("./pages/Coupons"));
const Shop = lazy(() => import("./pages/Shop"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Earnings = lazy(() => import("./pages/Earnings"));
const About = lazy(() => import("./pages/About"));
const BettingDemo = lazy(() => import("./pages/BettingDemo"));
const Market = lazy(() => import("./pages/Market"));

const Admin = lazy(() => import("./pages/Admin"));
const NotFound = lazy(() => import("./pages/NotFound"));
import { Navigate, useParams, useLocation } from "react-router-dom";
const RefRedirect = () => { const { code } = useParams(); return <Navigate to={`/auth?ref=${encodeURIComponent(code || '')}`} replace />; };

// Only the isolated practice view is public. All account records stay behind the guard.
function AccountOrSimulation({ children }: { children: React.ReactNode }) {
  const { search } = useLocation();
  return new URLSearchParams(search).get('mode') === 'demo' ? <Plans /> : <ProtectedRoute>{children}</ProtectedRoute>;
}

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: "instant" }); }, [pathname]);
  return null;
};

const RouteLoadBoundary = ({ children }: { children: React.ReactNode }) => {
  const { pathname } = useLocation();
  return <PageLoadBoundary key={pathname}>{children}</PageLoadBoundary>;
};

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1 } },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <Toaster />
        <Sonner position="top-center" />
        <BrowserRouter>
          <InstallPrompt />
          <ScrollToTop />
          <RouteLoadBoundary>
          <Suspense fallback={<div role="status" aria-label="Chargement de la page" className="flex min-h-screen items-center justify-center bg-background"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/market" element={<Market />} />
            <Route path="/r/:code" element={<RefRedirect />} />
            <Route path="/dashboard" element={
              <ProtectedRoute><Dashboard /></ProtectedRoute>
            } />
            <Route path="/plans" element={<Plans />} />
            <Route path="/equipements" element={
              <ProtectedRoute><EquipmentPlans /></ProtectedRoute>
            } />
            <Route path="/investments" element={
              <AccountOrSimulation><Investments /></AccountOrSimulation>
            } />
            <Route path="/team" element={
              <ProtectedRoute><Team /></ProtectedRoute>
            } />
            <Route path="/profile" element={
              <ProtectedRoute><Profile /></ProtectedRoute>
            } />
            <Route path="/profile/edit" element={
              <ProtectedRoute><ProfileEdit /></ProtectedRoute>
            } />
            <Route path="/profile/password" element={
              <ProtectedRoute><ChangePassword /></ProtectedRoute>
            } />
            <Route path="/profile/notifications" element={
              <ProtectedRoute><Notifications /></ProtectedRoute>
            } />
            <Route path="/profile/security" element={
              <ProtectedRoute><Security /></ProtectedRoute>
            } />
            <Route path="/install" element={<Install />} />
            <Route path="/help" element={<Help />} />
            <Route path="/transactions" element={
              <ProtectedRoute><Transactions /></ProtectedRoute>
            } />
            <Route path="/deposit" element={
              <ProtectedRoute><Deposit /></ProtectedRoute>
            } />
            <Route path="/deposit/status" element={
              <ProtectedRoute><DepositStatus /></ProtectedRoute>
            } />
            <Route path="/withdraw" element={
              <ProtectedRoute><Withdraw /></ProtectedRoute>
            } />
            <Route path="/positions" element={
              <ProtectedRoute><Positions /></ProtectedRoute>
            } />
            <Route path="/tasks" element={
              <AccountOrSimulation><Tasks /></AccountOrSimulation>
            } />

            <Route path="/news" element={
              <ProtectedRoute><News /></ProtectedRoute>
            } />
            <Route path="/news/:id" element={
              <ProtectedRoute><NewsArticle /></ProtectedRoute>
            } />
            <Route path="/quiz" element={
              <ProtectedRoute><Navigate to="/tasks?quiz=1" replace /></ProtectedRoute>
            } />
            <Route path="/redeem" element={
              <ProtectedRoute><Redeem /></ProtectedRoute>
            } />
            <Route path="/coupons" element={
              <ProtectedRoute><Coupons /></ProtectedRoute>
            } />
            <Route path="/shop" element={
              <ProtectedRoute><Shop /></ProtectedRoute>
            } />
            <Route path="/earnings" element={
              <ProtectedRoute><Earnings /></ProtectedRoute>
            } />
            <Route path="/about" element={
              <ProtectedRoute><About /></ProtectedRoute>
            } />

            <Route path="/privacy" element={<Privacy />} />

            <Route path="/admin" element={
              <AdminRoute><Admin /></AdminRoute>
            } />
            <Route path="/paris-demo" element={<BettingDemo />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
          </RouteLoadBoundary>
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
