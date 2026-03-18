import { useGetAgentStats } from "@workspace/api-client-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from "recharts";
import { Users, MessageSquare, Inbox, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Stats() {
  const { data: stats = [], isLoading } = useGetAgentStats();

  const totalCustomers = stats.reduce((acc, curr) => acc + curr.totalCustomers, 0);
  const totalMessages = stats.reduce((acc, curr) => acc + curr.totalMessages, 0);
  const totalUnread = stats.reduce((acc, curr) => acc + curr.unreadMessages, 0);

  const StatCard = ({ title, value, icon: Icon, colorClass }: any) => (
    <div className="bg-card border border-border p-6 rounded-2xl shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group">
      <div className={cn("absolute -right-6 -top-6 w-24 h-24 rounded-full opacity-10 group-hover:scale-150 transition-transform duration-500", colorClass.bg)} />
      <div className="flex justify-between items-start mb-4">
        <div className={cn("p-3 rounded-xl", colorClass.lightBg)}>
          <Icon className={cn("w-6 h-6", colorClass.text)} />
        </div>
      </div>
      <p className="text-muted-foreground font-medium text-sm mb-1">{title}</p>
      <h3 className="text-3xl font-bold font-display text-foreground tracking-tight">{value}</h3>
    </div>
  );

  return (
    <div className="flex-1 h-full bg-background overflow-y-auto">
      <div className="max-w-6xl mx-auto p-6 md:p-10 space-y-8">
        <div>
          <h1 className="text-3xl font-bold font-display text-foreground">Performance Overview</h1>
          <p className="text-muted-foreground mt-1 text-[15px]">Monitor your team's real-time statistics.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard title="Active Agents" value={stats.filter(s => s.isOnline).length} icon={Users} colorClass={{ bg: 'bg-emerald-500', lightBg: 'bg-emerald-500/10', text: 'text-emerald-400' }} />
          <StatCard title="Assigned Customers" value={totalCustomers} icon={TrendingUp} colorClass={{ bg: 'bg-indigo-500', lightBg: 'bg-indigo-500/10', text: 'text-indigo-400' }} />
          <StatCard title="Total Messages" value={totalMessages} icon={MessageSquare} colorClass={{ bg: 'bg-blue-500', lightBg: 'bg-blue-500/10', text: 'text-blue-400' }} />
          <StatCard title="Pending Replies" value={totalUnread} icon={Inbox} colorClass={{ bg: 'bg-rose-500', lightBg: 'bg-rose-500/10', text: 'text-rose-400' }} />
        </div>

        <div className="bg-card border border-border p-6 md:p-8 rounded-2xl shadow-sm mt-8">
          <h2 className="text-lg font-bold text-foreground mb-8 font-display">Messages Handled by Agent</h2>
          {isLoading ? (
             <div className="h-[350px] flex items-center justify-center text-muted-foreground">Loading chart data...</div>
          ) : stats.length === 0 ? (
             <div className="h-[350px] flex items-center justify-center text-muted-foreground">No data available</div>
          ) : (
            <div className="h-[350px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis 
                    dataKey="name" 
                    stroke="hsl(var(--muted-foreground))" 
                    fontSize={13} 
                    tickLine={false} 
                    axisLine={false} 
                    dy={10}
                  />
                  <YAxis 
                    stroke="hsl(var(--muted-foreground))" 
                    fontSize={13} 
                    tickLine={false} 
                    axisLine={false} 
                  />
                  <Tooltip
                    cursor={{ fill: 'hsl(var(--secondary)/0.5)' }}
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--popover))', 
                      border: '1px solid hsl(var(--border))', 
                      borderRadius: '12px',
                      color: 'hsl(var(--foreground))',
                      boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)'
                    }}
                    itemStyle={{ color: 'hsl(var(--primary))', fontWeight: 'bold' }}
                  />
                  <Bar dataKey="totalMessages" radius={[6, 6, 0, 0]} maxBarSize={60}>
                    {stats.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={`hsl(var(--primary) / ${0.7 + (index % 3) * 0.15})`} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
