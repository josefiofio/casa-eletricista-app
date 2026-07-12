import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Users, Wallet, Package, FileText, TrendingUp, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { brl, dateBR } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});

function Dashboard() {
  const stats = useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: async () => {
      const [clients, balances, items, quotes] = await Promise.all([
        supabase.from("clients").select("id", { count: "exact", head: true }),
        supabase.from("client_balances").select("balance"),
        supabase.from("items").select("id", { count: "exact", head: true }),
        supabase
          .from("quotes")
          .select("id, customer_name, total, created_at")
          .order("created_at", { ascending: false })
          .limit(5),
      ]);
      const totalDebt = (balances.data ?? []).reduce((acc, r) => acc + Number(r.balance || 0), 0);
      const debtors = (balances.data ?? []).filter((r) => Number(r.balance) > 0).length;
      return {
        clients: clients.count ?? 0,
        totalDebt,
        debtors,
        items: items.count ?? 0,
        recentQuotes: quotes.data ?? [],
      };
    },
  });

  const cards = [
    {
      label: "Clientes cadastrados",
      value: stats.data?.clients ?? "—",
      icon: Users,
      gradient: "bg-gradient-primary",
    },
    {
      label: "Total em aberto (fiado)",
      value: brl(stats.data?.totalDebt ?? 0),
      icon: Wallet,
      gradient: "bg-gradient-danger",
    },
    {
      label: "Devedores ativos",
      value: stats.data?.debtors ?? "—",
      icon: TrendingUp,
      gradient: "bg-gradient-accent",
    },
    {
      label: "Itens no catálogo",
      value: stats.data?.items ?? "—",
      icon: Package,
      gradient: "bg-gradient-success",
    },
  ];

  return (
    <div className="space-y-8 max-w-6xl">
      <div className="rounded-2xl bg-gradient-hero p-6 md:p-8 shadow-elegant relative overflow-hidden">
        <div className="absolute inset-0 bg-mesh opacity-70 pointer-events-none" />
        <div className="relative flex items-center justify-between flex-wrap gap-4 text-white">
          <div>
            <p className="text-sm text-white/70 uppercase tracking-wider font-semibold">Painel</p>
            <h1 className="text-3xl md:text-4xl font-bold mt-1">Bem-vindo de volta</h1>
            <p className="text-white/80 mt-1">Resumo geral da sua loja hoje.</p>
          </div>
          <div className="flex gap-2">
            <Button
              asChild
              variant="secondary"
              className="bg-white/15 hover:bg-white/25 text-white border-white/20 backdrop-blur"
            >
              <Link to="/clientes">
                <Plus /> Cliente
              </Link>
            </Button>
            <Button asChild className="bg-white text-primary hover:bg-white/90 shadow-glow">
              <Link to="/orcamentos/novo">
                <FileText /> Novo orçamento
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Card
            key={c.label}
            className="overflow-hidden relative shadow-card-hover hover:shadow-elegant transition-shadow border-primary/10"
          >
            <div
              className={`absolute top-0 right-0 h-24 w-24 ${c.gradient} opacity-10 rounded-full -mr-8 -mt-8 blur-2xl`}
            />
            <CardContent className="pt-6 relative">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">{c.label}</p>
                  <p className="text-2xl font-bold mt-2">{c.value}</p>
                </div>
                <div
                  className={`h-11 w-11 rounded-xl flex items-center justify-center ${c.gradient} shadow-glow`}
                >
                  <c.icon className="h-5 w-5 text-white" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Últimos orçamentos</CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link to="/orcamentos">Ver todos</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {stats.data?.recentQuotes.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              Nenhum orçamento ainda.{" "}
              <Link to="/orcamentos/novo" className="text-primary font-medium">
                Criar o primeiro
              </Link>
              .
            </p>
          ) : (
            <div className="divide-y">
              {stats.data?.recentQuotes.map((q) => (
                <div key={q.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium">{q.customer_name}</p>
                    <p className="text-xs text-muted-foreground">{dateBR(q.created_at)}</p>
                  </div>
                  <p className="font-semibold text-primary">{brl(q.total)}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
