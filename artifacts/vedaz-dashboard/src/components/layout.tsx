import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { Activity, Beaker, CheckCircle2, MessageSquare, Menu, LayoutDashboard } from "lucide-react";
import { Button } from "./ui/button";
import { Sheet, SheetContent, SheetTrigger } from "./ui/sheet";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/checker", label: "Chat Checker", icon: CheckCircle2 },
  { href: "/generator", label: "Chat Generator", icon: MessageSquare },
  { href: "/tester", label: "Quality Tester", icon: Beaker },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const NavLinks = () => (
    <nav className="space-y-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = location === item.href;
        return (
          <Link key={item.href} href={item.href} className="block">
            <Button
              variant={isActive ? "secondary" : "ghost"}
              className={cn("w-full justify-start gap-3 rounded-md px-3", isActive ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium" : "text-sidebar-foreground/70")}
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
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col border-r border-sidebar-border bg-sidebar h-screen sticky top-0">
        <div className="p-6">
          <div className="flex items-center gap-2 font-bold text-xl tracking-tight text-sidebar-primary">
            <Activity className="h-6 w-6" />
            <span>Vedaz AI</span>
          </div>
          <p className="text-xs text-sidebar-foreground/50 mt-1 font-mono uppercase tracking-wider">Evaluation Cockpit</p>
        </div>
        <div className="flex-1 px-4 py-2">
          <NavLinks />
        </div>
      </aside>

      {/* Mobile Nav */}
      <Sheet>
        <div className="lg:hidden flex items-center justify-between p-4 border-b bg-sidebar sticky top-0 z-50">
          <div className="flex items-center gap-2 font-bold text-sidebar-primary">
            <Activity className="h-5 w-5" />
            <span>Vedaz AI</span>
          </div>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="text-sidebar-foreground">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
        </div>
        <SheetContent side="left" className="w-64 bg-sidebar p-0 border-sidebar-border">
          <div className="p-6">
            <div className="flex items-center gap-2 font-bold text-xl text-sidebar-primary">
              <Activity className="h-6 w-6" />
              <span>Vedaz AI</span>
            </div>
          </div>
          <div className="px-4">
            <NavLinks />
          </div>
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="flex-1 p-4 lg:p-8 overflow-y-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
