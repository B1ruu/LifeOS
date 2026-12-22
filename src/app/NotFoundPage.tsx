import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function NotFoundPage() {
  return (
    <Card className="mx-auto mt-12 max-w-md">
      <CardHeader>
        <CardTitle>Page not found</CardTitle>
        <CardDescription>
          This route does not exist in the current LifeOS v0.5 workspace.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button asChild>
          <Link to="/overview">Go to Overview</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
