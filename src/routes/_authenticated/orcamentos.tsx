import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Plus, Download, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { brl, dateBR } from "@/lib/format";
import { generateQuotePdf } from "@/lib/pdf";

export const Route = createFileRoute("/_authenticated/orcamentos")({
  component: OrcamentosLayout,
});

function OrcamentosLayout() {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  // Show list only on exact /orcamentos, let children (novo) render their own UI.
  if (pathname !== "/orcamentos") return <Outlet />;
  return <OrcamentosList />;
}

function OrcamentosList() {
  const qc = useQueryClient();
  const list = useQuery({
    queryKey: ["quotes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("quotes")
        .select("*, quote_items(*)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("quotes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Orçamento removido");
      qc.invalidateQueries({ queryKey: ["quotes"] });
      qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
    },
  });

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold">Orçamentos</h1>
          <p className="text-muted-foreground mt-1">Gere orçamentos rápidos e exporte em PDF.</p>
        </div>
        <Button asChild>
          <Link to="/orcamentos/novo">
            <Plus /> Novo orçamento
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Histórico</CardTitle>
        </CardHeader>
        <CardContent>
          {list.isLoading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Carregando...</p>
          ) : list.data?.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground mb-4">Nenhum orçamento criado ainda.</p>
              <Button asChild>
                <Link to="/orcamentos/novo">
                  <Plus /> Criar o primeiro
                </Link>
              </Button>
            </div>
          ) : (
            <div className="divide-y">
              {list.data?.map((q) => (
                <div key={q.id} className="flex items-center justify-between py-3 gap-3">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{q.customer_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {dateBR(q.created_at)} • {q.quote_items?.length ?? 0} itens
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-primary">{brl(q.total)}</span>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() =>
                        generateQuotePdf({
                          customerName: q.customer_name,
                          customerNotes: q.customer_notes,
                          createdAt: q.created_at,
                          quoteId: q.id,
                          total: Number(q.total),
                          items: (q.quote_items ?? []).map((li) => ({
                            item_name: li.item_name,
                            quantity: Number(li.quantity),
                            unit_price: Number(li.unit_price),
                            line_total: Number(li.line_total),
                          })),
                        })
                      }
                    >
                      <Download className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => remove.mutate(q.id)}>
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
