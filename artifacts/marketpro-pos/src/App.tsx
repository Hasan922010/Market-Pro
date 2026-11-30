import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { Layout } from "./components/Layout";
import { ActivationGate } from "./components/ActivationGate";
import React, { useEffect } from "react";

// Pages
import Login from "./pages/login";
import Dashboard from "./pages/dashboard";
import Pos from "./pages/pos";
import Products from "./pages/products";
import Categories from "./pages/categories";
import Warehouse from "./pages/warehouse";
import Customers from "./pages/customers";
import Suppliers from "./pages/suppliers";
import Debts from "./pages/debts";
import Expenses from "./pages/expenses";
import Reports from "./pages/reports";
import Receipts from "./pages/receipts";
import Returns from "./pages/returns";
import Users from "./pages/users";
import Settings from "./pages/settings";
import About from "./pages/about";
import OpeningBalance from "./pages/openingBalance";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

const ProtectedRoute = ({ component: Component, roles, ...rest }: any) => {
  const { user } = useAuth();
  const [location, setLocation] = useLocation();

  useEffect(() => {
    if (!user) {
      setLocation('/login');
    } else if (roles && !roles.includes(user.role)) {
      setLocation('/');
    }
  }, [user, location, setLocation, roles]);

  if (!user || (roles && !roles.includes(user.role))) {
    return null;
  }

  return <Component {...rest} />;
};

function AppRouter() {
  const { user } = useAuth();
  
  return (
    <Layout>
      <Switch>
        <Route path="/login" component={Login} />
        
        <Route path="/">
          {() => <ProtectedRoute component={Dashboard} roles={['admin', 'director']} />}
        </Route>
        
        <Route path="/savdo">
          {() => <ProtectedRoute component={Pos} roles={['admin', 'director', 'seller']} />}
        </Route>
        
        <Route path="/tovarlar">
          {() => <ProtectedRoute component={Products} roles={['admin', 'warehouse']} />}
        </Route>

        <Route path="/kategoriyalar">
          {() => <ProtectedRoute component={Categories} roles={['admin', 'warehouse']} />}
        </Route>

        <Route path="/ombor">
          {() => <ProtectedRoute component={Warehouse} roles={['admin', 'director', 'warehouse']} />}
        </Route>

        <Route path="/mijozlar">
          {() => <ProtectedRoute component={Customers} roles={['admin', 'director']} />}
        </Route>

        <Route path="/yetkazuvchilar">
          {() => <ProtectedRoute component={Suppliers} roles={['admin', 'director', 'warehouse']} />}
        </Route>

        <Route path="/qarzlar">
          {() => <ProtectedRoute component={Debts} roles={['admin', 'director']} />}
        </Route>

        <Route path="/xarajatlar">
          {() => <ProtectedRoute component={Expenses} roles={['admin', 'director']} />}
        </Route>

        <Route path="/hisobotlar">
          {() => <ProtectedRoute component={Reports} roles={['admin', 'director']} />}
        </Route>

        <Route path="/cheklar">
          {() => <ProtectedRoute component={Receipts} roles={['admin', 'director', 'seller']} />}
        </Route>

        <Route path="/qaytarishlar">
          {() => <ProtectedRoute component={Returns} roles={['admin']} />}
        </Route>

        <Route path="/foydalanuvchilar">
          {() => <ProtectedRoute component={Users} roles={['admin']} />}
        </Route>

        <Route path="/sozlamalar">
          {() => <ProtectedRoute component={Settings} roles={['admin']} />}
        </Route>

        <Route path="/boshlangich-qoldiq">
          {() => <ProtectedRoute component={OpeningBalance} roles={['admin', 'warehouse']} />}
        </Route>

        <Route path="/haqida">
          {() => <ProtectedRoute component={About} roles={['admin', 'director', 'seller', 'warehouse']} />}
        </Route>

        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <ActivationGate>
              <AppRouter />
            </ActivationGate>
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
