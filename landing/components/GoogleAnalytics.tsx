"use client";

import { Suspense, useEffect, useRef } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import {
  ensureGtagConfigured,
  GA_MEASUREMENT_ID,
  trackEvent,
  trackPageView,
} from "@/lib/analytics";

function PageViewTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedPath = useRef<string | null>(null);

  useEffect(() => {
    const query = searchParams.toString();
    const url = query ? `${pathname}?${query}` : pathname;
    if (lastTrackedPath.current === url) return;
    lastTrackedPath.current = url;
    trackPageView(url);
  }, [pathname, searchParams]);

  return null;
}

function WebVitalsTracker() {
  useReportWebVitals((metric) => {
    trackEvent(metric.name, {
      value: Math.round(
        metric.name === "CLS" ? metric.value * 1000 : metric.value
      ),
      event_label: metric.id,
      metric_rating: metric.rating,
      non_interaction: true,
    });
  });

  return null;
}

export function GoogleAnalytics() {
  useEffect(() => {
    ensureGtagConfigured();
  }, []);

  if (!GA_MEASUREMENT_ID) return null;

  return (
    <>
      <Script
        id="ga4-gtag"
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
        strategy="afterInteractive"
      />
      <Suspense fallback={null}>
        <PageViewTracker />
      </Suspense>
      <WebVitalsTracker />
    </>
  );
}
