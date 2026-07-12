import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Search, ArrowRight, Phone, Wallet, Users2, Pencil, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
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
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { brl } from "@/lib/format";
import type { Tables } from "@/integrations/supabase/types";

export const Route = createFileRoute("/_authenticated/clientes")({
  component: ClientesPage,
});

type ClientBalanceRow = Tables<"client_balances">;

function ClientesPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    notes: "",
    isDebtor: false,
    debtAmount: "",
    debtDescription: "",
  });

  // Edit state — fetches full client data when opening
  const [editOpen, setEditOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: "", phone: "", notes: "" });

  // Delete state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteName, setDeleteName] = useState("");

  const list = useQuery({
    queryKey: ["clients-with-balance"],
    queryFn: async () => {
      const { data, error } = await supabase.from("client_balances").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });

  const create = useMutation({
    mutationFn: async (input: typeof form) => {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) throw new Error("Sem sessão");
      if (!input.name.trim()) throw new Error("Informe o nome");

      let initialDebt = 0;
      if (input.isDebtor) {
        initialDebt = Number(input.debtAmount.replace(",", "."));
        if (!Number.isFinite(initialDebt) || initialDebt <= 0) {
          throw new Error("Informe um valor de dívida válido");
        }
      }

      const { data: client, error } = await supabase
        .from("clients")
        .insert({
          owner_id: user.user.id,
          name: input.name.trim(),
          phone: input.phone.trim() || null,
          notes: input.notes.trim() || null,
        })
        .select()
        .single();
      if (error) throw error;

      if (input.isDebtor && initialDebt > 0) {
        const { error: txErr } = await supabase.from("debt_transactions").insert({
          owner_id: user.user.id,
          client_id: client.id,
          kind: "charge",
          amount: initialDebt,
          description: input.debtDescription.trim() || "Dívida inicial (cadastro)",
        });
        if (txErr) throw txErr;
      }

      return { client, isDebtor: input.isDebtor };
    },
    onSuccess: (result) => {
      toast.success(
        result.isDebtor ? "Cliente cadastrado com fiado registrado!" : "Cliente cadastrado!",
      );
      setOpen(false);
      setForm({
        name: "",
        phone: "",
        notes: "",
        isDebtor: false,
        debtAmount: "",
        debtDescription: "",
      });
      qc.invalidateQueries({ queryKey: ["clients-with-balance"] });
      qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
      qc.invalidateQueries({ queryKey: ["debtors"] });
      if (result.isDebtor) {
        navigate({ to: "/devedores" });
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMutation = useMutation({
    mutationFn: async (input: { id: string; name: string; phone: string; notes: string }) => {
      if (!input.name.trim()) throw new Error("Informe o nome");
      const { error } = await supabase
        .from("clients")
        .update({
          name: input.name.trim(),
          phone: input.phone.trim() || null,
          notes: input.notes.trim() || null,
        })
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Cliente atualizado!");
      setEditOpen(false);
      setEditId(null);
      qc.invalidateQueries({ queryKey: ["clients-with-balance"] });
      qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from("debt_transactions").delete().eq("client_id", id);
      const { error } = await supabase.from("clients").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Cliente excluído!");
      setDeleteOpen(false);
      setDeleteId(null);
      setDeleteName("");
      qc.invalidateQueries({ queryKey: ["clients-with-balance"] });
      qc.invalidateQueries({ queryKey: ["dashboard-stats"] });
      qc.invalidateQueries({ queryKey: ["debtors"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function handleOpenEdit(c: ClientBalanceRow) {
    if (!c.client_id) return;
    // Fetch the full client row (which has notes) from the clients table
    const { data } = await supabase.from("clients").select("*").eq("id", c.client_id).single();
    setEditId(c.client_id);
    setEditForm({
      name: data?.name ?? c.name ?? "",
      phone: data?.phone ?? c.phone ?? "",
      notes: data?.notes ?? "",
    });
    setEditOpen(true);
  }

  function handleOpenDelete(c: ClientBalanceRow) {
    if (!c.client_id) return;
    setDeleteId(c.client_id);
    setDeleteName(c.name ?? "—");
    setDeleteOpen(true);
  }

  const filtered = (list.data ?? []).filter((c) =>
    c.name?.toLowerCase().includes(search.toLowerCase()),
  );

  const totalDebt = (list.data ?? []).reduce((acc, c) => {
    const b = Number(c.balance || 0);
    return b > 0 ? acc + b : acc;
  }, 0);

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-hero p-6 md:p-8 shadow-elegant relative overflow-hidden">
        <div className="absolute inset-0 bg-mesh opacity-70 pointer-events-none" />
        <div className="relative flex items-center justify-between flex-wrap gap-4">
          <div className="text-white">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur text-xs font-medium mb-3">
              <Users2 className="h-3.5 w-3.5" /> Gestão de clientes
            </div>
            <h1 className="text-3xl md:text-4xl font-bold">Clientes</h1>
            <p className="text-white/80 mt-1 max-w-lg">
              Gerencie os clientes da loja, o fiado de cada um e mantenha tudo organizado.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <div className="px-3 py-2 rounded-lg bg-white/10 backdrop-blur border border-white/15">
                <p className="text-xs text-white/70">Total de clientes</p>
                <p className="text-lg font-bold text-white">{list.data?.length ?? 0}</p>
              </div>
              <div className="px-3 py-2 rounded-lg bg-white/10 backdrop-blur border border-white/15">
                <p className="text-xs text-white/70">Fiado em aberto</p>
                <p className="text-lg font-bold text-white">{brl(totalDebt)}</p>
              </div>
            </div>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="lg" className="bg-white text-primary hover:bg-white/90 shadow-glow">
                <Plus /> Novo cliente
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Cadastrar cliente</DialogTitle>
                <DialogDescription>
                  Preencha os dados. Marque a opção se o cliente já está devendo.
                </DialogDescription>
              </DialogHeader>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  create.mutate(form);
                }}
                className="space-y-4"
              >
                <div className="space-y-2">
                  <Label htmlFor="name">Nome *</Label>
                  <Input
                    id="name"
                    required
                    maxLength={100}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Telefone</Label>
                  <Input
                    id="phone"
                    maxLength={30}
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="notes">Observações</Label>
                  <Textarea
                    id="notes"
                    maxLength={500}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  />
                </div>

                <div className="rounded-xl border-2 border-dashed border-destructive/30 bg-destructive/5 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="h-9 w-9 rounded-lg bg-gradient-danger flex items-center justify-center shrink-0">
                        <Wallet className="h-4 w-4 text-white" />
                      </div>
                      <div>
                        <p className="font-semibold text-sm">Cliente está devendo?</p>
                        <p className="text-xs text-muted-foreground">
                          Ative para já registrar a dívida no fiado.
                        </p>
                      </div>
                    </div>
                    <Switch
                      checked={form.isDebtor}
                      onCheckedChange={(v) => setForm({ ...form, isDebtor: v })}
                    />
                  </div>

                  {form.isDebtor && (
                    <div className="space-y-3 pt-2 border-t border-destructive/20">
                      <div className="space-y-2">
                        <Label htmlFor="debt-amount">Valor da dívida (R$) *</Label>
                        <Input
                          id="debt-amount"
                          required
                          inputMode="decimal"
                          placeholder="0,00"
                          value={form.debtAmount}
                          onChange={(e) => setForm({ ...form, debtAmount: e.target.value })}
                        />
                        <p className="text-xs text-muted-foreground">
                          Aceita valores quebrados (ex: 45,50).
                        </p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="debt-desc">Descrição (opcional)</Label>
                        <Input
                          id="debt-desc"
                          maxLength={200}
                          placeholder="Ex: Compra de fios e disjuntores"
                          value={form.debtDescription}
                          onChange={(e) => setForm({ ...form, debtDescription: e.target.value })}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <DialogFooter>
                  <Button
                    type="submit"
                    disabled={create.isPending}
                    className="bg-gradient-primary shadow-elegant"
                  >
                    {create.isPending
                      ? "Salvando..."
                      : form.isDebtor
                        ? "Salvar e ir para o fiado"
                        : "Salvar"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Editar cliente</DialogTitle>
            <DialogDescription>Altere os dados do cliente e salve as mudanças.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!editId) return;
              updateMutation.mutate({ id: editId, ...editForm });
            }}
            className="space-y-4"
          >
            <div className="space-y-2">
              <Label htmlFor="edit-name">Nome *</Label>
              <Input
                id="edit-name"
                required
                maxLength={100}
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-phone">Telefone</Label>
              <Input
                id="edit-phone"
                maxLength={30}
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-notes">Observações</Label>
              <Textarea
                id="edit-notes"
                maxLength={500}
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={updateMutation.isPending}
                className="bg-gradient-primary shadow-elegant"
              >
                {updateMutation.isPending ? "Salvando..." : "Salvar alterações"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir cliente</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir <strong>{deleteName}</strong>? Todas as movimentações
              de fiado deste cliente também serão removidas. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90"
              onClick={() => {
                if (deleteId) deleteMutation.mutate(deleteId);
              }}
            >
              {deleteMutation.isPending ? "Excluindo..." : "Sim, excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Client List */}
      <Card className="shadow-card-hover border-primary/10">
        <CardHeader>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent>
          {list.isLoading ? (
            <p className="text-sm text-muted-foreground py-8 text-center">Carregando...</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              Nenhum cliente encontrado.
            </p>
          ) : (
            <div className="divide-y">
              {filtered.map((c) => {
                const balance = Number(c.balance || 0);
                return (
                  <div
                    key={c.client_id}
                    className="flex items-center justify-between py-3 px-2 rounded-md hover:bg-muted/50 transition-colors group"
                  >
                    <Link
                      to="/clientes/$id"
                      params={{ id: c.client_id! }}
                      className="flex items-center gap-3 min-w-0 flex-1"
                    >
                      <div className="h-10 w-10 rounded-full bg-gradient-primary text-white flex items-center justify-center font-semibold shrink-0">
                        {c.name?.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium truncate">{c.name}</p>
                        {c.phone && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                            <Phone className="h-3 w-3" /> {c.phone}
                          </p>
                        )}
                      </div>
                    </Link>
                    <div className="flex items-center gap-2 shrink-0">
                      {balance > 0 ? (
                        <Badge className="bg-gradient-danger text-white border-0">
                          {brl(balance)}
                        </Badge>
                      ) : balance < 0 ? (
                        <Badge className="bg-gradient-success text-white border-0">
                          crédito {brl(Math.abs(balance))}
                        </Badge>
                      ) : (
                        <Badge variant="secondary">quitado</Badge>
                      )}

                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity"
                        title="Editar cliente"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleOpenEdit(c);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                      </Button>

                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity"
                        title="Excluir cliente"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleOpenDelete(c);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>

                      <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
