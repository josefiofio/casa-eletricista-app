import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowLeft, Plus, Trash2, Download, Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { brl } from "@/lib/format";
import { generateQuotePdf } from "@/lib/pdf";

export const Route = createFileRoute("/_authenticated/orcamentos/novo")({
  component: NovoOrcamento,
});

type Line = { id: string; item_name: string; quantity: string; unit_price: string };

const num = (s: string) => Number(String(s).replace(",", ".")) || 0;

function NovoOrcamento() {
  const navigate = useNavigate();
  const [customerName, setCustomerName] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [lines, setLines] = useState<Line[]>([]);

  const items = useQuery({
    queryKey: ["items"],
    queryFn: async () => {
      const { data, error } = await supabase.from("items").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });

  const total = useMemo(
    () => lines.reduce((acc, l) => acc + num(l.quantity) * num(l.unit_price), 0),
    [lines],
  );

  function addItem(itemId: string) {
    const item = items.data?.find((i) => i.id === itemId);
    if (!item) return;
    setLines((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        item_name: item.name,
        quantity: "1",
        unit_price: String(item.unit_price),
      },
    ]);
  }

  function updateLine(id: string, patch: Partial<Line>) {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  }

  function removeLine(id: string) {
    setLines((prev) => prev.filter((l) => l.id !== id));
  }

  const save = useMutation({
    mutationFn: async () => {
      if (!customerName.trim()) throw new Error("Informe o nome do cliente/empresa");
      if (lines.length === 0) throw new Error("Adicione pelo menos um item");
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) throw new Error("Sem sessão");

      const { data: quote, error } = await supabase
        .from("quotes")
        .insert({
          owner_id: user.user.id,
          customer_name: customerName.trim(),
          customer_notes: customerNotes.trim() || null,
          total,
        })
        .select()
        .single();
      if (error) throw error;

      const payload = lines.map((l, idx) => ({
        quote_id: quote.id,
        item_name: l.item_name,
        quantity: num(l.quantity),
        unit_price: num(l.unit_price),
        line_total: num(l.quantity) * num(l.unit_price),
        position: idx,
      }));
      const { error: liErr } = await supabase.from("quote_items").insert(payload);
      if (liErr) throw liErr;
      return quote;
    },
    onSuccess: (q) => {
      toast.success("Orçamento salvo!");
      generateQuotePdf({
        customerName,
        customerNotes,
        createdAt: q.created_at,
        quoteId: q.id,
        total,
        items: lines.map((l) => ({
          item_name: l.item_name,
          quantity: num(l.quantity),
          unit_price: num(l.unit_price),
          line_total: num(l.quantity) * num(l.unit_price),
        })),
      });
      navigate({ to: "/orcamentos" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function exportOnly() {
    if (!customerName.trim()) return toast.error("Informe o nome do cliente");
    if (lines.length === 0) return toast.error("Adicione pelo menos um item");
    generateQuotePdf({
      customerName,
      customerNotes,
      createdAt: new Date().toISOString(),
      total,
      items: lines.map((l) => ({
        item_name: l.item_name,
        quantity: num(l.quantity),
        unit_price: num(l.unit_price),
        line_total: num(l.quantity) * num(l.unit_price),
      })),
    });
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <Button asChild variant="ghost" size="sm">
        <Link to="/orcamentos">
          <ArrowLeft /> Voltar
        </Link>
      </Button>

      <div>
        <h1 className="text-3xl font-bold">Novo orçamento</h1>
        <p className="text-muted-foreground mt-1">Monte a lista de itens e exporte em PDF.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dados do cliente</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="cname">Cliente / Empresa *</Label>
            <Input
              id="cname"
              maxLength={120}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Ex: Construtora ABC Ltda"
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="cnotes">Observações</Label>
            <Textarea
              id="cnotes"
              maxLength={500}
              rows={2}
              value={customerNotes}
              onChange={(e) => setCustomerNotes(e.target.value)}
              placeholder="CNPJ, endereço, condições..."
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-3">
            <CardTitle>Itens</CardTitle>
            <div className="flex items-center gap-2">
              <Select onValueChange={addItem}>
                <SelectTrigger className="w-72">
                  <SelectValue
                    placeholder={
                      items.data?.length ? "Adicionar item do catálogo" : "Nenhum item cadastrado"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {items.data?.map((i) => (
                    <SelectItem key={i.id} value={i.id}>
                      {i.name} — {brl(i.unit_price)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setLines((p) => [
                    ...p,
                    { id: crypto.randomUUID(), item_name: "", quantity: "1", unit_price: "0" },
                  ])
                }
              >
                <Plus /> Manual
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {lines.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Nenhum item ainda. Adicione um do catálogo ou crie manualmente.
              {items.data?.length === 0 && (
                <>
                  {" "}
                  Cadastre itens em{" "}
                  <Link to="/itens" className="text-primary font-medium">
                    Itens
                  </Link>
                  .
                </>
              )}
            </p>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-12 gap-2 text-xs font-medium text-muted-foreground px-2">
                <div className="col-span-5">Item</div>
                <div className="col-span-2 text-center">Qtd</div>
                <div className="col-span-2 text-right">Valor unit.</div>
                <div className="col-span-2 text-right">Subtotal</div>
                <div className="col-span-1"></div>
              </div>
              {lines.map((l) => (
                <div
                  key={l.id}
                  className="grid grid-cols-12 gap-2 items-center bg-muted/30 rounded-md p-2"
                >
                  <Input
                    className="col-span-5"
                    value={l.item_name}
                    onChange={(e) => updateLine(l.id, { item_name: e.target.value })}
                    placeholder="Descrição"
                  />
                  <Input
                    className="col-span-2 text-center"
                    inputMode="decimal"
                    value={l.quantity}
                    onChange={(e) => updateLine(l.id, { quantity: e.target.value })}
                  />
                  <Input
                    className="col-span-2 text-right"
                    inputMode="decimal"
                    value={l.unit_price}
                    onChange={(e) => updateLine(l.id, { unit_price: e.target.value })}
                  />
                  <div className="col-span-2 text-right font-semibold">
                    {brl(num(l.quantity) * num(l.unit_price))}
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="col-span-1"
                    onClick={() => removeLine(l.id)}
                  >
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          <div className="mt-6 flex items-center justify-between border-t pt-4">
            <div>
              <p className="text-sm text-muted-foreground">Total</p>
              <p className="text-3xl font-bold text-primary">{brl(total)}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={exportOnly} disabled={lines.length === 0}>
                <Download /> Exportar PDF
              </Button>
              <Button onClick={() => save.mutate()} disabled={save.isPending}>
                <Save /> {save.isPending ? "Salvando..." : "Salvar e gerar PDF"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
