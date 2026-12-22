import { createBrowserRouter, Navigate } from "react-router-dom";
import React, { Suspense } from "react";
import { NotFoundPage } from "@/app/NotFoundPage";
import { RouteErrorBoundary } from "@/app/RouteErrorBoundary";
import { AppShell } from "@/components/layout/AppShell";

const OverviewPage = React.lazy(() => import("@/modules/overview/OverviewPage").then(m => ({ default: m.OverviewPage })));
const ProjectsPage = React.lazy(() => import("@/modules/projects/ProjectsPage").then(m => ({ default: m.ProjectsPage })));
const ProjectDetailPage = React.lazy(() => import("@/modules/projects/ProjectDetailPage").then(m => ({ default: m.ProjectDetailPage })));
const TasksPage = React.lazy(() => import("@/modules/tasks/TasksPage").then(m => ({ default: m.TasksPage })));
const HabitsPage = React.lazy(() => import("@/modules/habits/HabitsPage").then(m => ({ default: m.HabitsPage })));
const FinancePage = React.lazy(() => import("@/modules/finance/FinancePage").then(m => ({ default: m.FinancePage })));
const VaultPage = React.lazy(() => import("@/modules/vault/VaultPage").then(m => ({ default: m.VaultPage })));
const AnalyticsPage = React.lazy(() => import("@/modules/analytics/AnalyticsPage").then(m => ({ default: m.AnalyticsPage })));
const SettingsPage = React.lazy(() => import("@/modules/settings/SettingsPage").then(m => ({ default: m.SettingsPage })));

function PageLoader() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#151515] p-12 text-[#e9ebdf]">
      <div className="flex items-center gap-3 text-xs tracking-wider uppercase font-mono text-[#888884]">
        <div className="h-2 w-2 animate-pulse bg-[#518dd2]" />
        Loading module...
      </div>
    </div>
  );
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppShell />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <Navigate to="/overview" replace /> },
      { path: "overview", element: <Suspense fallback={<PageLoader />}><OverviewPage /></Suspense> },
      { path: "projects", element: <Suspense fallback={<PageLoader />}><ProjectsPage /></Suspense> },
      { path: "projects/:projectId", element: <Suspense fallback={<PageLoader />}><ProjectDetailPage /></Suspense> },
      { path: "tasks", element: <Suspense fallback={<PageLoader />}><TasksPage /></Suspense> },
      { path: "habits", element: <Suspense fallback={<PageLoader />}><HabitsPage /></Suspense> },
      { path: "finance", element: <Suspense fallback={<PageLoader />}><FinancePage /></Suspense> },
      { path: "vault", element: <Suspense fallback={<PageLoader />}><VaultPage /></Suspense> },
      { path: "analytics", element: <Suspense fallback={<PageLoader />}><AnalyticsPage /></Suspense> },
      { path: "settings", element: <Suspense fallback={<PageLoader />}><SettingsPage /></Suspense> },
      { path: "settings/storage", element: <Navigate to="/settings" replace /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
