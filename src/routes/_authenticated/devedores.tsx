import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { AlertCircle, Phone, ArrowRight, CheckCircle2, Pencil } from "lucide-react";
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
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { brl } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/devedores")({
  component: DevedoresPage,
});

function DevedoresPage() {
  const qc = useQueryClient();
  const list = useQuery({
    queryKey: ["debtors"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("client_balances")
        .select("*")
        .gt("balance", 0)
        .order("balance", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const total = (list.data ?? []).reduce((acc, r) => acc + Number(r.balance || 0), 0);

  const settle = useMutation({
    mutationFn: async (row: { client_id: string; balance: number }) => {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) throw new Error("Sem sessão");
      const { error } = await supabase.from("debt_transactions").insert({
        owner_id: user.user.id,
        client_id: row.client_id,
        kind: "payment",
        amount: row.balance,
        description: "Quitação total",
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Dívida quitada!");
      qc.invalidateQueries({ queryKey: ["debtors"] });
      qc.invalidateQueries({ queryKey: ["clients-with-balance"] });
      qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-3xl font-bold">Relatório de devedores</h1>
        <p className="text-muted-foreground mt-1">
          Clientes com saldo em aberto ordenados pela maior dívida.
        </p>
      </div>

      <Card className="bg-gradient-to-br from-destructive/10 to-destructive/5 border-destructive/30">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-full bg-destructive/15 flex items-center justify-center">
              <AlertCircle className="h-5 w-5 text-destructive" />
            </div>
            <div>
              <CardDescription>Total a receber</CardDescription>
              <CardTitle className="text-3xl text-destructive">{brl(total)}</CardTitle>
            </div>
          </div>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Clientes em aberto ({list.data?.length ?? 0})</CardTitle>
        </CardHeader>
        <CardContent>
          {list.isLoading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Carregando...</p>
          ) : list.data?.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Nenhum cliente devendo.{" "}
            </p>
          ) : (
            <div className="divide-y">
              {list.data?.map((c) => (
                <div
                  key={c.client_id}
                  className="flex items-center justify-between py-3 px-2 gap-3 flex-wrap"
                >
                  <Link
                    to="/clientes/$id"
                    params={{ id: c.client_id! }}
                    className="flex-1 min-w-0 group flex items-center gap-2 rounded-md hover:bg-muted/50 px-1"
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{c.name}</p>
                      {c.phone && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {c.phone}
                        </p>
                      )}
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground opacity-100 md:opacity-0 md:group-hover:opacity-100 ml-auto shrink-0" />
                  </Link>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-destructive text-lg">{brl(c.balance!)}</span>
                    <EditDebtDialog
                      clientId={c.client_id!}
                      currentBalance={Number(c.balance)}
                      clientName={c.name!}
                    />
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-success/40 text-success hover:bg-success/10 hover:text-success"
                        >
                          <CheckCircle2 className="h-4 w-4" /> Quitar
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Quitar dívida de {c.name}?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Será registrado um pagamento de <b>{brl(c.balance!)}</b>, zerando a
                            dívida. O cliente sairá desta lista.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() =>
                              settle.mutate({ client_id: c.client_id!, balance: Number(c.balance) })
                            }
                          >
                            Confirmar quitação
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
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

function EditDebtDialog({
  clientId,
  currentBalance,
  clientName,
}: {
  clientId: string;
  currentBalance: number;
  clientName: string;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"set" | "charge" | "payment">("set");
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = Number(value.replace(",", "."));
    if (!Number.isFinite(v) || v <= 0) return toast.error("Valor inválido");
    setLoading(true);
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) throw new Error("Sem sessão");

      if (mode === "set") {
        const diff = v - currentBalance;
        if (diff === 0) {
          toast.info("Saldo já é este valor");
        } else {
          const { error } = await supabase.from("debt_transactions").insert({
            owner_id: user.user.id,
            client_id: clientId,
            kind: diff > 0 ? "charge" : "payment",
            amount: Math.abs(diff),
            description: "Ajuste manual do saldo",
          });
          if (error) throw error;
        }
      } else {
        const { error } = await supabase.from("debt_transactions").insert({
          owner_id: user.user.id,
          client_id: clientId,
          kind: mode,
          amount: v,
          description: mode === "charge" ? "Fiado adicionado" : "Pagamento parcial",
        });
        if (error) throw error;
      }

      toast.success("Saldo atualizado");
      qc.invalidateQueries({ queryKey: ["debtors"] });
      qc.invalidateQueries({ queryKey: ["clients-with-balance"] });
      qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
      qc.invalidateQueries({ queryKey: ["client-txs", clientId] });
      setOpen(false);
      setValue("");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <Pencil className="h-4 w-4" /> Editar
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar dívida de {clientName}</DialogTitle>
          <DialogDescription>
            Saldo atual: <b>{brl(currentBalance)}</b>
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <RadioGroup
            value={mode}
            onValueChange={(v) => setMode(v as typeof mode)}
            className="grid gap-2"
          >
            <label className="flex items-center gap-2 rounded-md border p-2 cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/5">
              <RadioGroupItem value="set" /> <span>Definir novo saldo total</span>
            </label>
            <label className="flex items-center gap-2 rounded-md border p-2 cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/5">
              <RadioGroupItem value="charge" /> <span>Adicionar fiado (+)</span>
            </label>
            <label className="flex items-center gap-2 rounded-md border p-2 cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/5">
              <RadioGroupItem value="payment" /> <span>Registrar pagamento (−)</span>
            </label>
          </RadioGroup>
          <div className="space-y-2">
            <Label htmlFor="v">Valor (R$)</Label>
            <Input
              id="v"
              required
              inputMode="decimal"
              placeholder="0,00"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={loading}>
              {loading ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
