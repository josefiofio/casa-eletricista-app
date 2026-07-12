import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Zap, Sparkles, ShieldCheck, TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — Loja do Eletricista" },
      { name: "description", content: "Acesse o painel de gestão da loja." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Bem-vindo de volta!");
    navigate({ to: "/dashboard" });
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/dashboard` },
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Conta criada! Você já pode entrar.");
  }

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-hero">
      <div className="absolute inset-0 bg-mesh opacity-90 pointer-events-none" />
      <div className="absolute top-1/4 -left-24 h-96 w-96 rounded-full bg-accent/25 blur-3xl" />
      <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-primary/30 blur-3xl" />

      <div className="relative z-10 min-h-screen grid lg:grid-cols-2">
        {/* Painel esquerdo com branding */}
        <div className="hidden lg:flex flex-col justify-between p-12 text-white">
          <Link to="/" className="inline-flex items-center gap-3 w-fit">
            <div className="h-11 w-11 rounded-xl bg-gradient-accent flex items-center justify-center shadow-glow">
              <Zap className="h-6 w-6 text-accent-foreground" strokeWidth={2.5} />
            </div>
            <span className="font-bold text-lg">Loja do Eletricista</span>
          </Link>

          <div className="space-y-6 max-w-md">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur border border-white/15 text-xs font-medium">
              <Sparkles className="h-3.5 w-3.5" /> Sistema completo de gestão
            </div>
            <h2 className="text-4xl font-bold leading-tight">
              Controle total da sua loja em um só painel.
            </h2>
            <p className="text-white/80 text-lg">
              Clientes, fiado, catálogo e orçamentos com PDF profissional — tudo simples e no seu
              ritmo.
            </p>

            <div className="grid gap-3 pt-4">
              {[
                {
                  icon: TrendingUp,
                  title: "Fiado sob controle",
                  desc: "Saldo por cliente em tempo real.",
                },
                {
                  icon: ShieldCheck,
                  title: "Seguro e privado",
                  desc: "Só você acessa seus dados.",
                },
                {
                  icon: Sparkles,
                  title: "Orçamentos em PDF",
                  desc: "Envie propostas profissionais.",
                },
              ].map((f) => (
                <div
                  key={f.title}
                  className="flex items-start gap-3 p-3 rounded-xl bg-white/5 backdrop-blur border border-white/10"
                >
                  <div className="h-9 w-9 rounded-lg bg-gradient-accent flex items-center justify-center shrink-0">
                    <f.icon className="h-4 w-4 text-accent-foreground" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm">{f.title}</p>
                    <p className="text-xs text-white/70">{f.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p className="text-xs text-white/60">© {new Date().getFullYear()} Loja do Eletricista</p>
        </div>

        {/* Formulário */}
        <div className="flex items-center justify-center p-6 md:p-12">
          <div className="w-full max-w-md">
            <div className="flex lg:hidden flex-col items-center mb-8 text-white">
              <div className="h-14 w-14 rounded-2xl bg-gradient-accent flex items-center justify-center shadow-glow mb-4">
                <Zap className="h-7 w-7 text-accent-foreground" strokeWidth={2.5} />
              </div>
              <h1 className="text-2xl font-bold">Loja do Eletricista</h1>
              <p className="text-sm text-white/80 mt-1">Gestão de clientes e orçamentos</p>
            </div>

            <Card className="shadow-elegant border-white/20 backdrop-blur-xl bg-card/95">
              <CardHeader className="space-y-1">
                <CardTitle className="text-2xl">Acessar painel</CardTitle>
                <CardDescription>
                  Entre com seu e-mail e senha para gerenciar sua loja.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="signin">
                  <TabsList className="grid grid-cols-2 w-full">
                    <TabsTrigger value="signin">Entrar</TabsTrigger>
                    <TabsTrigger value="signup">Criar conta</TabsTrigger>
                  </TabsList>

                  <TabsContent value="signin">
                    <form onSubmit={handleSignIn} className="space-y-4 mt-4">
                      <div className="space-y-2">
                        <Label htmlFor="email">E-mail</Label>
                        <Input
                          id="email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="voce@loja.com"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="password">Senha</Label>
                        <Input
                          id="password"
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                        />
                      </div>
                      <Button
                        type="submit"
                        className="w-full bg-gradient-primary shadow-elegant hover:opacity-95"
                        disabled={loading}
                      >
                        {loading ? "Entrando..." : "Entrar no painel"}
                      </Button>
                    </form>
                  </TabsContent>

                  <TabsContent value="signup">
                    <form onSubmit={handleSignUp} className="space-y-4 mt-4">
                      <div className="space-y-2">
                        <Label htmlFor="email2">E-mail</Label>
                        <Input
                          id="email2"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="voce@loja.com"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="password2">Senha (mín. 6 caracteres)</Label>
                        <Input
                          id="password2"
                          type="password"
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                        />
                      </div>
                      <Button
                        type="submit"
                        className="w-full bg-gradient-primary shadow-elegant hover:opacity-95"
                        disabled={loading}
                      >
                        {loading ? "Criando..." : "Criar minha conta"}
                      </Button>
                    </form>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>

            <p className="text-center text-xs text-white/70 mt-6">
              Ao entrar você concorda com o uso pessoal do sistema.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
