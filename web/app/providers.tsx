"use client";

import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { TooltipProvider } from "@radix-ui/react-tooltip";
import { SettingsProvider, useSettings } from "@/lib/hooks/settings";
import { WalletProvider } from "@/lib/hooks/wallet";
import { ToastProvider } from "@/components/ui/toast";

function Motion({ children }: { children: React.ReactNode }) {
  const { reducedMotion } = useSettings();
  return (
    <MotionConfig
      reducedMotion={reducedMotion ? "always" : "never"}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </MotionConfig>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true } },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <SettingsProvider>
        <Motion>
          <TooltipProvider delayDuration={250}>
            <ToastProvider>
              <WalletProvider>{children}</WalletProvider>
            </ToastProvider>
          </TooltipProvider>
        </Motion>
      </SettingsProvider>
    </QueryClientProvider>
  );
}
