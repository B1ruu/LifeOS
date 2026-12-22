import { isRouteErrorResponse, Link, useRouteError } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  return (
    msg.includes("failed to fetch dynamically imported module") ||
    msg.includes("importing a module script failed") ||
    msg.includes("loading chunk") ||
    msg.includes("dynamically imported module")
  );
}

export function RouteErrorBoundary() {
  const error = useRouteError();

  let title = "Something went wrong";
  let detail = "An unexpected error occurred while rendering this view.";
  let technicalMessage: string | null = null;

  if (isRouteErrorResponse(error)) {
    title = `${error.status} ${error.statusText}`;
    detail = "The requested page could not be loaded.";
  } else if (isChunkLoadError(error)) {
    title = "App updated";
    detail = "A newer version of LifeOS is available. Reload the page to load the updated module.";
    technicalMessage = error instanceof Error ? error.message : null;
  } else if (error instanceof Error) {
    technicalMessage = error.message;
  } else if (typeof error === "string" && error.trim()) {
    technicalMessage = error;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md rounded-none border-border-strong">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{detail}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {technicalMessage && (
            <p className="break-words border border-border bg-surface p-3 font-mono-num text-xs text-text-muted">
              {technicalMessage}
            </p>
          )}
          <div className="flex gap-2">
            <Button asChild className="rounded-none">
              <Link to="/overview">Return to Overview</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="rounded-none"
              onClick={() => window.location.reload()}
            >
              Reload
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
