import { Link, useLocation } from "wouter";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Activity, Beaker, CheckCircle2, MessageSquare, Menu, LayoutDashboard, X } from "lucide-react";
import { Button } from "./ui/button";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/checker", label: "Chat Checker", icon: CheckCircle2 },
  { href: "/generator", label: "Chat Generator", icon: MessageSquare },
  { href: "/tester", label: "Quality Tester", icon: Beaker },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const NavLinks = ({ onNavigate }: { onNavigate?: () => void }) => (
    <nav className="space-y-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = location === item.href;
        return (
          <Link key={item.href} href={item.href} className="block" onClick={onNavigate}>
            <Button
              variant={isActive ? "secondary" : "ghost"}
              className={cn(
                "w-full justify-start gap-3 rounded-md px-3",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                  : "text-sidebar-foreground/70"
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Button>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">

      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-50 flex items-center justify-between px-4 py-3 border-b bg-sidebar">
        <div className="flex items-center gap-2 font-bold text-sidebar-primary">
          <Activity className="h-5 w-5" />
          <span>Vedaz AI</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="text-sidebar-foreground"
          onClick={() => setMobileOpen(true)}
        >
          <Menu className="h-5 w-5" />
        </Button>
      </header>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          {/* Drawer panel */}
          <div className="relative z-10 w-64 h-full bg-sidebar border-r border-sidebar-border flex flex-col">
            <div className="flex items-center justify-between p-6">
              <div className="flex items-center gap-2 font-bold text-xl text-sidebar-primary">
                <Activity className="h-6 w-6" />
                <span>Vedaz AI</span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="text-sidebar-foreground/70 -mr-2"
                onClick={() => setMobileOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="px-4">
              <NavLinks onNavigate={() => setMobileOpen(false)} />
            </div>
          </div>
        </div>
      )}

      {/* Body: sidebar + main */}
      <div className="flex flex-1 min-h-0">
        {/* Desktop sidebar */}
        <aside className="hidden lg:flex w-64 flex-col border-r border-sidebar-border bg-sidebar sticky top-0 h-screen">
          <div className="p-6">
            <div className="flex items-center gap-2 font-bold text-xl tracking-tight text-sidebar-primary">
              <Activity className="h-6 w-6" />
              <span>Vedaz AI</span>
            </div>
            <p className="text-xs text-sidebar-foreground/50 mt-1 font-mono uppercase tracking-wider">
              Evaluation Cockpit
            </p>
          </div>
          <div className="flex-1 px-4 py-2">
            <NavLinks />
          </div>
          <div className="px-6 py-4 border-t border-sidebar-border">
            <p className="text-[11px] text-sidebar-foreground/40 font-mono">Developed by</p>
            <p className="text-xs text-sidebar-foreground/70 font-semibold mt-0.5">Prince Malhotra</p>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 min-w-0 overflow-y-auto">
          <div className="p-4 lg:p-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
