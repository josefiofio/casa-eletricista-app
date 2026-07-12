import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Plus, Minus, Phone, StickyNote, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { brl, dateTimeBR } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/clientes/$id")({
  component: ClienteDetalhe,
});

function ClienteDetalhe() {
  const { id } = Route.useParams();
  const qc = useQueryClient();

  const client = useQuery({
    queryKey: ["client", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("clients").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });

  const txs = useQuery({
    queryKey: ["client-txs", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("debt_transactions")
        .select("*")
        .eq("client_id", id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const balance = (txs.data ?? []).reduce(
    (acc, t) => acc + (t.kind === "charge" ? Number(t.amount) : -Number(t.amount)),
    0,
  );

  const addTx = useMutation({
    mutationFn: async (input: {
      kind: "charge" | "payment";
      amount: number;
      description?: string;
    }) => {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) throw new Error("Sem sessão");
      const { error } = await supabase.from("debt_transactions").insert({
        owner_id: user.user.id,
        client_id: id,
        kind: input.kind,
        amount: input.amount,
        description: input.description || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["client-txs", id] });
      qc.invalidateQueries({ queryKey: ["clients-with-balance"] });
      qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
    },
  });

  const removeTx = useMutation({
    mutationFn: async (txId: string) => {
      const { error } = await supabase.from("debt_transactions").delete().eq("id", txId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Lançamento removido");
      qc.invalidateQueries({ queryKey: ["client-txs", id] });
      qc.invalidateQueries({ queryKey: ["clients-with-balance"] });
    },
  });

  if (client.isLoading) return <p className="text-muted-foreground">Carregando...</p>;
  if (!client.data) return <p className="text-muted-foreground">Cliente não encontrado.</p>;

  return (
    <div className="space-y-6 max-w-4xl">
      <Button asChild variant="ghost" size="sm">
        <Link to="/clientes">
          <ArrowLeft /> Voltar
        </Link>
      </Button>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-2xl">{client.data.name}</CardTitle>
            <CardDescription className="space-y-1 pt-1">
              {client.data.phone && (
                <span className="flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5" />
                  {client.data.phone}
                </span>
              )}
              {client.data.notes && (
                <span className="flex items-start gap-1.5">
                  <StickyNote className="h-3.5 w-3.5 mt-0.5" />
                  {client.data.notes}
                </span>
              )}
            </CardDescription>
          </CardHeader>
        </Card>

        <Card
          className={
            balance > 0
              ? "border-destructive/40 bg-destructive/5"
              : "border-success/40 bg-success/5"
          }
        >
          <CardHeader>
            <CardDescription>Saldo devedor</CardDescription>
            <CardTitle className={`text-3xl ${balance > 0 ? "text-destructive" : "text-success"}`}>
              {brl(balance)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="flex gap-2 flex-wrap">
        <TxDialog
          kind="charge"
          onSubmit={async (input) => {
            await addTx.mutateAsync(input);
            toast.success("Fiado registrado");
          }}
        />
        <TxDialog
          kind="payment"
          onSubmit={async (input) => {
            await addTx.mutateAsync(input);
            toast.success("Pagamento registrado");
          }}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Movimentações</CardTitle>
        </CardHeader>
        <CardContent>
          {txs.data?.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Nenhum lançamento ainda.
            </p>
          ) : (
            <div className="divide-y">
              {txs.data?.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-3 gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-9 w-9 rounded-full flex items-center justify-center shrink-0 ${t.kind === "charge" ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success"}`}
                    >
                      {t.kind === "charge" ? (
                        <Plus className="h-4 w-4" />
                      ) : (
                        <Minus className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium truncate">
                        {t.description || (t.kind === "charge" ? "Compra a prazo" : "Pagamento")}
                      </p>
                      <p className="text-xs text-muted-foreground">{dateTimeBR(t.created_at)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={t.kind === "charge" ? "destructive" : "secondary"}
                      className={
                        t.kind === "payment" ? "bg-success/15 text-success border-success/30" : ""
                      }
                    >
                      {t.kind === "charge" ? "+" : "−"} {brl(t.amount)}
                    </Badge>
                    <Button variant="ghost" size="icon" onClick={() => removeTx.mutate(t.id)}>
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

function TxDialog({
  kind,
  onSubmit,
}: {
  kind: "charge" | "payment";
  onSubmit: (input: {
    kind: "charge" | "payment";
    amount: number;
    description?: string;
  }) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);

  const isCharge = kind === "charge";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={isCharge ? "default" : "secondary"}>
          {isCharge ? <Plus /> : <Minus />} {isCharge ? "Adicionar fiado" : "Registrar pagamento"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isCharge ? "Novo fiado" : "Registrar pagamento"}</DialogTitle>
          <DialogDescription>
            {isCharge
              ? "Registre uma compra a prazo deste cliente."
              : "Abata parte ou toda a dívida atual."}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const value = Number(amount.replace(",", "."));
            if (!Number.isFinite(value) || value <= 0) return toast.error("Valor inválido");
            setLoading(true);
            try {
              await onSubmit({ kind, amount: value, description });
              setOpen(false);
              setAmount("");
              setDescription("");
            } catch (e) {
              toast.error((e as Error).message);
            } finally {
              setLoading(false);
            }
          }}
          className="space-y-4"
        >
          <div className="space-y-2">
            <Label htmlFor="amount">Valor (R$) *</Label>
            <Input
              id="amount"
              required
              inputMode="decimal"
              placeholder="0,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="desc">{isCharge ? "Descrição da compra" : "Observação"}</Label>
            <Input
              id="desc"
              maxLength={200}
              placeholder={isCharge ? "Ex: 10 metros de fio 2,5mm" : "Ex: pagou em dinheiro"}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={loading}>
              {loading ? "Salvando..." : "Confirmar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
