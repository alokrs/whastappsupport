import { useState } from "react";
import { useGetAgents, useCreateAgent, useUpdateAgent, useDeleteAgent, type Agent } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Search, Plus, MoreHorizontal, Pencil, Trash2, Shield, User } from "lucide-react";
import { format } from "date-fns";
import { cn, getInitials } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { AnimatePresence, motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

const formSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters").or(z.literal("")),
});

function AgentModal({ 
  isOpen, onClose, agent 
}: { 
  isOpen: boolean; onClose: () => void; agent?: Agent 
}) {
  const createAgent = useCreateAgent();
  const updateAgent = useUpdateAgent();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: agent?.name || "",
      email: agent?.email || "",
      password: "",
    },
  });

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    try {
      if (agent) {
        await updateAgent.mutateAsync({
          id: agent.id,
          data: {
            name: values.name,
            email: values.email,
            password: values.password || null,
          }
        });
        toast({ title: "Agent updated successfully" });
      } else {
        if (!values.password) {
          form.setError("password", { message: "Password is required for new agents" });
          return;
        }
        await createAgent.mutateAsync({
          data: { name: values.name, email: values.email, password: values.password }
        });
        toast({ title: "Agent created successfully" });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/agents"] });
      onClose();
    } catch (err: any) {
      toast({ title: "Operation failed", description: err.message, variant: "destructive" });
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-0 bg-background/80 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className="w-full max-w-md bg-card border border-border shadow-2xl rounded-2xl overflow-hidden relative z-10"
          >
            <div className="p-6 border-b border-border">
              <h2 className="text-xl font-bold font-display">{agent ? 'Edit Agent' : 'Create New Agent'}</h2>
            </div>
            <form onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-5">
              <div className="space-y-1">
                <label className="text-sm font-medium text-muted-foreground">Full Name</label>
                <input 
                  {...form.register("name")}
                  className="w-full bg-input text-foreground border-2 border-border focus:border-primary px-4 py-3 rounded-xl outline-none transition-all"
                />
                {form.formState.errors.name && <p className="text-xs text-destructive mt-1">{form.formState.errors.name.message}</p>}
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium text-muted-foreground">Email Address</label>
                <input 
                  {...form.register("email")} type="email"
                  className="w-full bg-input text-foreground border-2 border-border focus:border-primary px-4 py-3 rounded-xl outline-none transition-all"
                />
                {form.formState.errors.email && <p className="text-xs text-destructive mt-1">{form.formState.errors.email.message}</p>}
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium text-muted-foreground">Password {agent && "(leave blank to keep current)"}</label>
                <input 
                  {...form.register("password")} type="password"
                  className="w-full bg-input text-foreground border-2 border-border focus:border-primary px-4 py-3 rounded-xl outline-none transition-all"
                />
                {form.formState.errors.password && <p className="text-xs text-destructive mt-1">{form.formState.errors.password.message}</p>}
              </div>
              <div className="flex gap-3 justify-end pt-4">
                <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl font-medium text-muted-foreground hover:bg-secondary transition-colors">Cancel</button>
                <button type="submit" disabled={form.formState.isSubmitting} className="px-6 py-2.5 bg-primary text-primary-foreground font-semibold rounded-xl hover:bg-emerald-500 shadow-lg shadow-primary/20 transition-all">
                  {form.formState.isSubmitting ? "Saving..." : "Save Agent"}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default function Agents() {
  const { data: agents = [], isLoading } = useGetAgents();
  const deleteAgent = useDeleteAgent();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<Agent | undefined>(undefined);

  const filtered = agents.filter(a => a.name.toLowerCase().includes(search.toLowerCase()) || a.email.toLowerCase().includes(search.toLowerCase()));

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this agent?")) return;
    try {
      await deleteAgent.mutateAsync({ id });
      queryClient.invalidateQueries({ queryKey: ["/api/agents"] });
      toast({ title: "Agent deleted" });
    } catch (e: any) {
      toast({ title: "Failed to delete", description: e.message, variant: "destructive" });
    }
  }

  const openEdit = (agent: Agent) => {
    setEditingAgent(agent);
    setModalOpen(true);
  }

  const openCreate = () => {
    setEditingAgent(undefined);
    setModalOpen(true);
  }

  return (
    <div className="flex-1 h-full bg-background overflow-y-auto">
      <div className="max-w-6xl mx-auto p-6 md:p-10 space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold font-display text-foreground">Team Agents</h1>
            <p className="text-muted-foreground mt-1 text-[15px]">Manage your support team members and their access.</p>
          </div>
          
          <button onClick={openCreate} className="bg-primary hover:bg-emerald-500 text-primary-foreground font-semibold px-6 py-3 rounded-xl shadow-lg shadow-primary/25 hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center gap-2">
            <Plus className="w-5 h-5" /> Add Agent
          </button>
        </div>

        <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-border bg-card/50">
            <div className="relative max-w-sm">
              <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text" placeholder="Search agents..." value={search} onChange={e => setSearch(e.target.value)}
                className="w-full bg-input border border-border/50 focus:border-primary pl-10 pr-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 transition-all text-sm"
              />
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-secondary/30">
                  <th className="px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Agent</th>
                  <th className="px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Role</th>
                  <th className="px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Joined</th>
                  <th className="px-6 py-4 text-xs font-semibold text-muted-foreground uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr><td colSpan={5} className="p-10 text-center text-muted-foreground">Loading agents...</td></tr>
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={5} className="p-10 text-center text-muted-foreground">No agents found</td></tr>
                ) : filtered.map(agent => (
                  <tr key={agent.id} className="hover:bg-secondary/50 transition-colors group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-primary/80 to-emerald-500 flex items-center justify-center text-white font-bold shadow-sm">
                          {getInitials(agent.name)}
                        </div>
                        <div>
                          <p className="font-semibold text-foreground">{agent.name}</p>
                          <p className="text-sm text-muted-foreground">{agent.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5">
                        {agent.role === 'manager' ? <Shield className="w-4 h-4 text-indigo-400" /> : <User className="w-4 h-4 text-muted-foreground" />}
                        <span className={cn("text-sm font-medium capitalize", agent.role === 'manager' ? 'text-indigo-400' : 'text-muted-foreground')}>{agent.role}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={cn("inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border", agent.isOnline ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-secondary text-muted-foreground border-border")}>
                        <span className={cn("w-1.5 h-1.5 rounded-full", agent.isOnline ? "bg-emerald-400" : "bg-muted-foreground")} />
                        {agent.isOnline ? "Online" : "Offline"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-muted-foreground">
                      {format(new Date(agent.createdAt), "MMM d, yyyy")}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => openEdit(agent)} className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors" title="Edit">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(agent.id)} className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors" title="Delete">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      
      {modalOpen && <AgentModal isOpen={modalOpen} onClose={() => setModalOpen(false)} agent={editingAgent} />}
    </div>
  );
}
