import { useEffect } from "react";
import { RouterProvider } from "react-router-dom";
import { router } from "@/app/router";
import { getOrCreateSettings } from "@/db/queries/settings";
import { checkAndRequestPersistence } from "@/lib/storage";

export function App() {
  useEffect(() => {
    void getOrCreateSettings();
    void checkAndRequestPersistence();
  }, []);

  return <RouterProvider router={router} />;
}
