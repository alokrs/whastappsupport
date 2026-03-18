import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Loader2 } from "lucide-react";

import { setupFetchInterceptor } from "@/lib/fetch-interceptor";
import { useAuth } from "@/hooks/use-auth";
import { useAppSocket } from "@/hooks/use-socket";

import { AppNav } from "@/components/layout/app-nav";
import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";
import Agents from "@/pages/agents";
import Stats from "@/pages/stats";
import NotFound from "@/pages/not-found";

// Initialize the fetch interceptor globally before rendering
setupFetchInterceptor();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    }
  }
});

function ProtectedRoute({ component: Component, allowedRoles, params }: any) {
  const { user, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    setLocation("/login");
    return null;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    setLocation("/");
    return null;
  }

  return <Component params={params} />;
}

function MainLayout() {
  useAppSocket(); // Initialize real-time updates for authenticated session

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <AppNav />
      <Switch>
        <Route path="/" component={() => <ProtectedRoute component={Dashboard} />} />
        <Route path="/chat/:id">
          {(params) => <ProtectedRoute component={Dashboard} params={params} />}
        </Route>
        <Route path="/agents" component={() => <ProtectedRoute component={Agents} allowedRoles={['manager']} />} />
        <Route path="/stats" component={() => <ProtectedRoute component={Stats} allowedRoles={['manager']} />} />
        <Route component={NotFound} />
      </Switch>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Switch>
            <Route path="/login" component={Login} />
            <Route path="/*" component={MainLayout} />
          </Switch>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
