import { Link, useLocation } from "wouter";
import { MessageSquare, Users, BarChart2, LogOut, Wifi, WifiOff } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { useUpdateMyStatus, getGetMeQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

export function AppNav() {
  const { logout, user } = useAuth();
  const [location] = useLocation();
  const queryClient = useQueryClient();
  const updateStatus = useUpdateMyStatus();
  const [statusLoading, setStatusLoading] = useState(false);

  const handleToggleStatus = async () => {
    if (!user) return;
    setStatusLoading(true);
    try {
      await updateStatus.mutateAsync({ data: { isOnline: !user.isOnline } });
      queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
    } catch (e) {
      console.error("Status update failed", e);
    } finally {
      setStatusLoading(false);
    }
  };

  const NavItem = ({ href, icon: Icon, label, activeMatches }: { href: string, icon: any, label: string, activeMatches: string[] }) => {
    const isActive = location === href || activeMatches.some(match => location.startsWith(match));
    return (
      <Link
        href={href}
        title={label}
        className={cn(
          "p-3 rounded-2xl transition-all duration-300 relative group flex items-center justify-center",
          isActive
            ? "bg-primary/10 text-primary shadow-sm"
            : "text-muted-foreground hover:bg-secondary hover:text-foreground"
        )}
      >
        <Icon className="w-6 h-6 stroke-[2.5px]" />
        {isActive && (
          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-primary rounded-r-full" />
        )}
      </Link>
    );
  };

  return (
    <nav className="w-[72px] h-full bg-wa-header border-r border-border flex flex-col items-center py-6 gap-4 z-30 shrink-0">
      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-emerald-600 flex items-center justify-center text-primary-foreground font-bold shadow-lg shadow-primary/20 mb-4 text-lg tracking-tighter">
        WA
      </div>

      <div className="flex flex-col gap-3 w-full px-3">
        <NavItem href="/" icon={MessageSquare} label="Chats" activeMatches={['/chat']} />

        {user?.role === 'manager' && (
          <>
            <NavItem href="/agents" icon={Users} label="Agents" activeMatches={['/agents']} />
            <NavItem href="/stats" icon={BarChart2} label="Stats" activeMatches={['/stats']} />
          </>
        )}
      </div>

      <div className="mt-auto flex flex-col gap-3 items-center w-full px-3">
        {/* Online / Offline toggle for agents and managers */}
        <button
          onClick={handleToggleStatus}
          disabled={statusLoading}
          title={user?.isOnline ? "Go Offline" : "Go Online"}
          className={cn(
            "w-full flex items-center justify-center p-3 rounded-2xl transition-all",
            user?.isOnline
              ? "bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20"
              : "bg-secondary text-muted-foreground hover:text-foreground hover:bg-secondary/80"
          )}
        >
          {user?.isOnline
            ? <Wifi className="w-5 h-5" />
            : <WifiOff className="w-5 h-5" />
          }
        </button>

        {/* Avatar with online indicator */}
        <div className="relative">
          <div
            className="w-11 h-11 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center font-bold text-white shadow-md cursor-pointer hover:ring-4 hover:ring-primary/20 transition-all"
            title={user?.name}
          >
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <span
            className={cn(
              "absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-wa-header",
              user?.isOnline ? "bg-emerald-400" : "bg-muted-foreground"
            )}
          />
        </div>

        <button
          onClick={() => logout()}
          title="Logout"
          className="p-3 w-full flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-2xl transition-colors"
        >
          <LogOut className="w-6 h-6" />
        </button>
      </div>
    </nav>
  );
}
