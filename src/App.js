import React, { useEffect } from "react";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import ProtectedRoute from "./ProtectedRoute";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Reimbursement from "./pages/Reimbursement";

const queryClient = new QueryClient();

/** Runs scroll UX once, and rebinds reveals on route changes */
function ScrollUX() {
    const location = useLocation();

    useEffect(() => {
        const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        // --- Ensure progress bar exists just once
        let progress = document.querySelector(".scroll-progress");
        if (!progress) {
            progress = document.createElement("div");
            progress.className = "scroll-progress";
            document.body.appendChild(progress);
        }

        // --- Progress bar update (rAF-throttled)
        let rafId = null;
        const updateProgress = () => {
            const h = document.documentElement;
            const max = h.scrollHeight - h.clientHeight;
            const pct = max > 0 ? h.scrollTop / max : 0;
            progress.style.width = (pct * 100).toFixed(2) + "%";
            rafId = null;
        };
        const onScrollProgress = () => {
            if (rafId == null) rafId = requestAnimationFrame(updateProgress);
        };

        // --- Header scrolled state (works if you have .custom-header or .mobile-header)
        const header = document.querySelector(".custom-header") || document.querySelector(".mobile-header");
        let headerTicking = false;
        const onScrollHeader = () => {
            if (!header) return;
            if (!headerTicking) {
                headerTicking = true;
                requestAnimationFrame(() => {
                    const scrolled = window.scrollY > 12;
                    header.classList.toggle("header--scrolled", scrolled);
                    headerTicking = false;
                });
            }
        };

        // --- Reveal-on-scroll using IntersectionObserver
        let io = null;
        const observeReveals = () => {
            const targets = document.querySelectorAll(
                ".reveal, .reveal-up, .reveal-down, .reveal-left, .reveal-right, .reveal-scale"
            );
            if (prefersReduced || !("IntersectionObserver" in window)) {
                targets.forEach((el) => el.classList.add("in"));
                return () => {};
            }

            io = new IntersectionObserver(
                (entries, obs) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) {
                            entry.target.classList.add("in");
                            obs.unobserve(entry.target); // reveal once
                        }
                    });
                },
                { root: null, rootMargin: "0px 0px -10% 0px", threshold: 0.05 }
            );

            targets.forEach((el) => io.observe(el));

            return () => {
                if (io) io.disconnect();
            };
        };

        // Bind listeners
        document.addEventListener("scroll", onScrollProgress, { passive: true });
        document.addEventListener("scroll", onScrollHeader, { passive: true });

        // Initial paint
        updateProgress();
        onScrollHeader();

        // Start/refresh reveals (important on route change)
        const cleanupReveals = observeReveals();

        // Cleanup
        return () => {
            document.removeEventListener("scroll", onScrollProgress);
            document.removeEventListener("scroll", onScrollHeader);
            if (rafId) cancelAnimationFrame(rafId);
            if (cleanupReveals) cleanupReveals();
        };
    }, [location.pathname]); // re-run when the route changes

    return null;
}

function AppShell() {
    return (
      <>
        <ScrollUX />
        <Routes>
          <Route path="/login" element={<Login />} />
  
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Index />
              </ProtectedRoute>
            }
          />
  
          <Route
            path="/reimbursement"
            element={
              <ProtectedRoute>
                <Reimbursement />
              </ProtectedRoute>
            }
          />
        </Routes>
      </>
    );
  }
  

const App = () => (
    <QueryClientProvider client={queryClient}>
        <BrowserRouter>
            <AppShell />
        </BrowserRouter>
    </QueryClientProvider>
);

export default App;


