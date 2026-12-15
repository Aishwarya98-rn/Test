import "@ant-design/v5-patch-for-react-19";
import React, { useEffect, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { KortexThemeProvider } from "@/theme/ThemeContext";
import { AppShellLayout } from "@/components/organisms/AppShellLayout";
import "@/index.css";

const PUBLIC_PATHS = ["/", "/login", "/reset-password"];

export default function KortexApp({ Component, pageProps }) {
  const router = useRouter();
  const [updateNotification, setUpdateNotification] = useState(0);
  const [authorized, setAuthorized] = useState(true);

  const isPublic = PUBLIC_PATHS.includes(router.pathname);
  const showChrome = !isPublic;

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!router.isReady) return;
    const token = localStorage.getItem("token");
    const username = localStorage.getItem("username");

    if (router.pathname === "/login" && token && username) {
      router.replace("/dashboard");
      return;
    }

    if (!isPublic && (!token || !username)) {
      setAuthorized(false);
      router.replace("/login");
      return;
    }

    setAuthorized(true);
  }, [router.isReady, router.pathname, isPublic]);

  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Kortex | KPMG LLMOps Platform</title>
      </Head>
      <KortexThemeProvider>
        <AppShellLayout showChrome={showChrome}>
          {authorized ? (
            <Component
              {...pageProps}
              setUpdateNotification={setUpdateNotification}
              updateNotification={updateNotification}
            />
          ) : null}
        </AppShellLayout>
      </KortexThemeProvider>
    </>
  );
}
