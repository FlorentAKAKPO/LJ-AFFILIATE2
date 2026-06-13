import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useLocation } from "wouter";
import {
  LayoutDashboard, Wallet, Users, Package, ShoppingCart, Bell, Settings,
  CreditCard, Plus, Trash2, Edit3, Lock, Menu, X, LogOut, RefreshCw,
  TrendingUp, Check, ArrowLeft, Zap, ChevronRight, AlertCircle,
} from "lucide-react";

type MenuKey =
  | "dashboard" | "revenus" | "ventes" | "users"
  | "products" | "orders" | "notifications" | "payments" | "settings";

interface Toast { id: number; msg: string; type: "success" | "error" | "info"; }

const MENUS: { key: MenuKey; label: string; icon: React.ReactNode }[] = [
  { key: "dashboard", label: "Dashboard", icon: <LayoutDashboard size={16} /> },
  { key: "revenus", label: "Revenus", icon: <Wallet size={16} /> },
  { key: "ventes", label: "Ventes", icon: <TrendingUp size={16} /> },
  { key: "users", label: "Affiliés", icon: <Users size={16} /> },
  { key: "products", label: "Produits", icon: <Package size={16} /> },
  { key: "orders", label: "Commandes", icon: <ShoppingCart size={16} /> },
  { key: "notifications", label: "Notifications", icon: <Bell size={16} /> },
  { key: "payments", label: "Paiements", icon: <CreditCard size={16} /> },
  { key: "settings", label: "Paramètres", icon: <Settings size={16} /> },
];

export default function AdminPage() {
  const [, navigate] = useLocation();
  const [menu, setMenu] = useState<MenuKey>("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [products, setProducts] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const toastCounter = useRef(0);

  /* product form */
  const [editProduct, setEditProduct] = useState<any>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [productForm, setProductForm] = useState({ name: "", description: "", price: "", promo_price: "", image_url: "" });
  const [imageFile, setImageFile] = useState<File | null>(null);

  /* settings form */
  const [commissionRate, setCommissionRate] = useState(20);
  const [adminPw, setAdminPw] = useState("");
  const [newAdminPw, setNewAdminPw] = useState("");

  /* ─── toast helper ─── */
  const addToast = useCallback((msg: string, type: Toast["type"] = "success") => {
    const id = ++toastCounter.current;
    setToasts((t) => [...t, { id, msg, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  /* ─── auth guard ─── */
  useEffect(() => {
    if (localStorage.getItem("admin") !== "true") {
      navigate("/admin-login");
      return;
    }
    load();
  }, []);

  /* ─── load ─── */
  const load = useCallback(async () => {
    const [{ data: p }, { data: u }, { data: o }] = await Promise.all([
      supabase.from("products").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("orders").select("*").order("created_at", { ascending: false }),
    ]);
    setProducts(p || []);
    setUsers(u || []);
    setOrders(o || []);
  }, []);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
    addToast("Données actualisées.", "info");
  };

  /* ─── image upload ─── */
  async function uploadImage() {
    if (!imageFile) return "";
    const fileName = `product-${Date.now()}.${imageFile.name.split(".").pop()}`;
    const { error } = await supabase.storage.from("products").upload(fileName, imageFile);
    if (error) return "";
    return supabase.storage.from("products").getPublicUrl(fileName).data.publicUrl;
  }

  /* ─── product CRUD ─── */
  async function saveProduct() {
    if (!productForm.name || !productForm.price) { addToast("Nom et prix requis.", "error"); return; }
    let img = productForm.image_url;
    if (imageFile) img = await uploadImage();
    if (editProduct) {
      await supabase.from("products").update({ ...productForm, image_url: img }).eq("id", editProduct.id);
      addToast("Produit modifié ✓");
    } else {
      await supabase.from("products").insert({ ...productForm, image_url: img, active: true, affiliate_link: "lj-" + Date.now() });
      addToast("Produit ajouté ✓");
    }
    setShowAdd(false);
    setEditProduct(null);
    setProductForm({ name: "", description: "", price: "", promo_price: "", image_url: "" });
    setImageFile(null);
    load();
  }

  async function deleteProduct(id: string) {
    if (!confirm("Supprimer ce produit ?")) return;
    await supabase.from("products").delete().eq("id", id);
    addToast("Produit supprimé.");
    load();
  }

  async function toggleProduct(p: any) {
    await supabase.from("products").update({ active: !p.active }).eq("id", p.id);
    load();
  }

  /* ─── user mgmt ─── */
  async function deleteUser(id: string) {
    if (!confirm("Supprimer cet affilié ?")) return;
    await supabase.from("profiles").delete().eq("id", id);
    addToast("Affilié supprimé.");
    load();
  }

  /* ─── order status ─── */
  async function setOrderStatus(id: string, status: string) {
    await supabase.from("orders").update({ status }).eq("id", id);
    addToast(`Statut → ${status}`);
    load();
  }

  /* ─── settings ─── */
  async function saveCommissionRate() {
    await supabase.from("profiles").update({ commission_rate: commissionRate }).neq("id", "");
    addToast("Taux de commission mis à jour ✓");
  }

  const signOut = () => {
    localStorage.removeItem("admin");
    navigate("/");
  };

  /* ─── computed stats ─── */
  const totalRevenue = orders.filter((o) => o.status === "paid").reduce((s: number, o: any) => s + Number(o.amount || 0), 0);
  const pendingOrders = orders.filter((o) => o.status === "pending").length;
  const paidOrders = orders.filter((o) => o.status === "paid").length;

  /* ─── sidebar ─── */
  const Sidebar = () => (
    <aside
      className={`
        flex flex-col w-64 xl:w-72 h-screen border-r border-white/[0.05]
        fixed top-0 left-0 z-40 transition-transform duration-300
        md:relative md:translate-x-0 md:z-auto
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
      `}
      style={{ background: "rgba(5,5,5,0.97)", backdropFilter: "blur(40px)" }}
    >
      <div className="p-5 border-b border-white/[0.05] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-red-600 flex items-center justify-center" style={{ boxShadow: "0 0 20px rgba(255,30,45,0.4)" }}>
            <Zap size={14} fill="white" color="white" />
          </div>
          <div className="font-black text-[15px]">LJ <span className="text-red-500">ADMIN</span></div>
        </div>
        <button onClick={() => setSidebarOpen(false)} className="md:hidden p-1 rounded-lg hover:bg-white/5 transition text-white/40">
          <X size={18} />
        </button>
      </div>

      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {MENUS.map((m) => (
          <button
            key={m.key}
            onClick={() => { setMenu(m.key); setSidebarOpen(false); }}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition group ${
              menu === m.key
                ? "bg-red-600 text-white shadow-lg shadow-red-600/20"
                : "text-white/40 hover:text-white hover:bg-white/[0.06]"
            }`}
          >
            <span className={menu === m.key ? "text-white" : "text-white/30 group-hover:text-white/70 transition"}>{m.icon}</span>
            {m.label}
            {m.key === "orders" && pendingOrders > 0 && (
              <span className="ml-auto badge badge-yellow text-[11px]">{pendingOrders}</span>
            )}
            {menu !== m.key && <ChevronRight size={13} className="ml-auto text-white/10 group-hover:text-white/30 transition" />}
          </button>
        ))}
      </nav>

      <div className="p-4 border-t border-white/[0.05] shrink-0">
        <button
          onClick={signOut}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm text-white/40 hover:text-red-400 hover:bg-red-500/10 transition"
        >
          <LogOut size={15} /> Déconnexion
        </button>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen bg-[#050505] text-white flex" style={{ fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif" }}>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <Sidebar />

      {/* ─── TOAST ─── */}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type === "error" ? "toast-error" : t.type === "success" ? "toast-success" : ""}`}>
            <span className="text-sm font-medium">{t.msg}</span>
          </div>
        ))}
      </div>

      {/* ─── MAIN ─── */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.05]"
          style={{ background: "rgba(5,5,5,0.9)", backdropFilter: "blur(24px)" }}>
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="md:hidden p-2 rounded-xl hover:bg-white/5 transition">
              <Menu size={18} />
            </button>
            <h2 className="font-bold text-lg capitalize">
              {MENUS.find((m) => m.key === menu)?.label}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={refresh} className="p-2 rounded-xl hover:bg-white/5 transition text-white/40 hover:text-white">
              <RefreshCw size={15} className={refreshing ? "animate-spin" : ""} />
            </button>
            <button onClick={() => navigate("/")} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs text-white/40 hover:text-white hover:bg-white/5 transition">
              <ArrowLeft size={13} /> Accueil
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 p-5 sm:p-6 lg:p-8 overflow-auto">

          {/* ═══ DASHBOARD ═══ */}
          {menu === "dashboard" && (
            <div className="fade-in">
              <p className="text-white/30 text-sm mb-6">Vue d'ensemble de la plateforme</p>
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
                {[
                  { label: "Revenus plateforme", value: `${totalRevenue} FCFA`, icon: <Wallet size={18} />, color: "text-green-400", bg: "bg-green-400/10" },
                  { label: "Commandes totales", value: orders.length, icon: <ShoppingCart size={18} />, color: "text-blue-400", bg: "bg-blue-400/10" },
                  { label: "Affiliés actifs", value: users.length, icon: <Users size={18} />, color: "text-purple-400", bg: "bg-purple-400/10" },
                  { label: "Produits actifs", value: products.filter((p) => p.active).length, icon: <Package size={18} />, color: "text-orange-400", bg: "bg-orange-400/10" },
                ].map((s) => (
                  <div key={s.label} className="glass rounded-[18px] p-5">
                    <div className={`w-9 h-9 rounded-xl ${s.bg} flex items-center justify-center ${s.color} mb-3`}>{s.icon}</div>
                    <p className="text-white/40 text-xs mb-1">{s.label}</p>
                    <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                  </div>
                ))}
              </div>
              {/* Recent orders preview */}
              <h3 className="text-white/50 text-xs uppercase tracking-wider mb-3">Dernières commandes</h3>
              <div className="space-y-2">
                {orders.slice(0, 5).map((o: any) => (
                  <div key={o.id} className="glass rounded-xl p-4 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{o.product_name || "—"}</p>
                      <p className="text-white/30 text-xs">{o.email} · {o.phone}</p>
                    </div>
                    <span className={`badge shrink-0 ${o.status === "paid" ? "badge-green" : o.status === "pending" ? "badge-yellow" : "badge-red"}`}>{o.status}</span>
                  </div>
                ))}
                {orders.length === 0 && <p className="text-white/20 text-sm text-center py-8">Aucune commande</p>}
              </div>
            </div>
          )}

          {/* ═══ REVENUS ═══ */}
          {menu === "revenus" && (
            <div className="fade-in">
              <p className="text-white/30 text-sm mb-6">Revenus générés par la plateforme</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                {[
                  { label: "Revenus totaux", value: `${totalRevenue} FCFA`, color: "text-green-400" },
                  { label: "Commandes payées", value: paidOrders, color: "text-blue-400" },
                  { label: "En attente paiement", value: pendingOrders, color: "text-yellow-400" },
                ].map((s) => (
                  <div key={s.label} className="glass rounded-[18px] p-6">
                    <p className="text-white/40 text-xs mb-1">{s.label}</p>
                    <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                  </div>
                ))}
              </div>
              <h3 className="text-white/50 text-xs uppercase tracking-wider mb-3">Revenus par affilié</h3>
              <div className="space-y-2">
                {users.map((u: any) => {
                  const userOrders = orders.filter((o) => o.affiliate_code === u.affiliate_code);
                  const revenue = userOrders.filter((o) => o.status === "paid").reduce((s: number, o: any) => s + Number(o.amount || 0), 0);
                  return (
                    <div key={u.id} className="glass rounded-xl p-4 flex items-center gap-4">
                      <div className="w-9 h-9 rounded-full bg-red-600/20 flex items-center justify-center text-sm font-bold text-red-400">
                        {u.username?.[0]?.toUpperCase() || "?"}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium text-sm">{u.username}</p>
                        <p className="text-white/30 text-xs">{u.affiliate_code}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-green-400 font-bold text-sm">{revenue} FCFA</p>
                        <p className="text-white/30 text-xs">{userOrders.length} cmd</p>
                      </div>
                    </div>
                  );
                })}
                {users.length === 0 && <p className="text-white/20 text-sm text-center py-8">Aucun affilié</p>}
              </div>
            </div>
          )}

          {/* ═══ VENTES ═══ */}
          {menu === "ventes" && (
            <div className="fade-in">
              <p className="text-white/30 text-sm mb-6">{orders.length} vente{orders.length !== 1 ? "s" : ""} au total</p>
              <div className="space-y-2">
                {orders.map((o: any) => (
                  <div key={o.id} className="glass rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{o.product_name || "Produit inconnu"}</p>
                      <p className="text-white/40 text-xs mt-0.5">{o.firstname} {o.lastname} · {o.email}</p>
                      <p className="text-white/20 text-xs">{o.phone} · {o.country}</p>
                    </div>
                    <div className="flex items-center gap-2 sm:flex-col sm:items-end shrink-0">
                      <span className="text-white/30 text-xs">{o.payment_method?.split("(")[0]?.trim()}</span>
                      <span className={`badge ${o.status === "paid" ? "badge-green" : o.status === "pending" ? "badge-yellow" : "badge-red"}`}>{o.status}</span>
                    </div>
                  </div>
                ))}
                {orders.length === 0 && (
                  <div className="glass rounded-2xl p-12 text-center text-white/20">
                    <ShoppingCart size={36} className="mx-auto mb-3 opacity-30" />
                    <p>Aucune vente</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ AFFILIÉS ═══ */}
          {menu === "users" && (
            <div className="fade-in">
              <p className="text-white/30 text-sm mb-6">{users.length} affilié{users.length !== 1 ? "s" : ""} inscrits</p>
              <div className="space-y-3">
                {users.map((u: any) => (
                  <div key={u.id} className="glass rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-red-600/20 flex items-center justify-center font-bold text-red-400 shrink-0">
                      {u.username?.[0]?.toUpperCase() || "?"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{u.username}</p>
                      <p className="text-white/40 text-xs">{u.email}</p>
                      <span className="badge badge-red text-[11px] mt-1">code: {u.affiliate_code}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => deleteUser(u.id)}
                        className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition"
                        title="Supprimer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
                {users.length === 0 && (
                  <div className="glass rounded-2xl p-12 text-center text-white/20">
                    <Users size={36} className="mx-auto mb-3 opacity-30" />
                    <p>Aucun affilié</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ PRODUITS ═══ */}
          {menu === "products" && (
            <div className="fade-in">
              <div className="flex items-center justify-between mb-6">
                <p className="text-white/30 text-sm">{products.length} produit{products.length !== 1 ? "s" : ""}</p>
                <button
                  onClick={() => { setShowAdd(true); setEditProduct(null); setProductForm({ name: "", description: "", price: "", promo_price: "", image_url: "" }); }}
                  className="btn-red flex items-center gap-2 text-sm px-4 py-2.5 h-auto rounded-xl"
                >
                  <Plus size={15} /> Ajouter produit
                </button>
              </div>

              {(showAdd || editProduct) && (
                <div className="glass rounded-2xl p-6 mb-6 space-y-3">
                  <h3 className="font-semibold mb-2">{editProduct ? "Modifier produit" : "Nouveau produit"}</h3>
                  <input className="input" placeholder="Nom du produit *" value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} />
                  <textarea className="input resize-none" rows={2} placeholder="Description" value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} />
                  <div className="grid grid-cols-2 gap-3">
                    <input className="input mb-0" placeholder="Prix (FCFA) *" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} />
                    <input className="input mb-0" placeholder="Prix promo" value={productForm.promo_price} onChange={(e) => setProductForm({ ...productForm, promo_price: e.target.value })} />
                  </div>
                  <input className="input" placeholder="URL image (ou choisir fichier)" value={productForm.image_url} onChange={(e) => setProductForm({ ...productForm, image_url: e.target.value })} />
                  <div className="flex items-center gap-2">
                    <input type="file" accept="image/*" onChange={(e) => setImageFile(e.target.files?.[0] || null)} className="text-sm text-white/40 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-red-600/20 file:text-red-400 file:cursor-pointer" />
                    {imageFile && <span className="text-xs text-white/40">{imageFile.name}</span>}
                  </div>
                  <div className="flex gap-3 pt-1">
                    <button onClick={saveProduct} className="btn-red px-5 py-2.5 text-sm h-auto rounded-xl">
                      {editProduct ? "Enregistrer" : "Ajouter"}
                    </button>
                    <button onClick={() => { setShowAdd(false); setEditProduct(null); }} className="btn-ghost px-5 py-2.5 text-sm h-auto rounded-xl">
                      Annuler
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {products.map((p: any) => (
                  <div key={p.id} className="glass rounded-xl p-4 flex items-center gap-4">
                    {p.image_url && (
                      <img src={p.image_url} alt={p.name} className="w-12 h-12 rounded-xl object-cover shrink-0" />
                    )}
                    {!p.image_url && (
                      <div className="w-12 h-12 rounded-xl bg-red-600/10 flex items-center justify-center shrink-0">
                        <Package size={18} className="text-red-400/40" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{p.name}</p>
                      <p className="text-white/40 text-xs">{p.price} FCFA {p.promo_price ? `· promo ${p.promo_price} FCFA` : ""}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => toggleProduct(p)}
                        className={`badge cursor-pointer transition ${p.active ? "badge-green" : "badge-red opacity-50"}`}
                      >
                        {p.active ? "Actif" : "Inactif"}
                      </button>
                      <button
                        onClick={() => { setEditProduct(p); setProductForm({ name: p.name, description: p.description || "", price: p.price, promo_price: p.promo_price || "", image_url: p.image_url || "" }); }}
                        className="p-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 transition"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        onClick={() => deleteProduct(p.id)}
                        className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
                {products.length === 0 && (
                  <div className="glass rounded-2xl p-12 text-center text-white/20">
                    <Package size={36} className="mx-auto mb-3 opacity-30" />
                    <p>Aucun produit</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ COMMANDES ═══ */}
          {menu === "orders" && (
            <div className="fade-in">
              <div className="flex items-center gap-3 mb-6 flex-wrap">
                <p className="text-white/30 text-sm">{orders.length} commande{orders.length !== 1 ? "s" : ""}</p>
                <span className="badge badge-yellow">{pendingOrders} en attente</span>
                <span className="badge badge-green">{paidOrders} payées</span>
              </div>
              <div className="space-y-3">
                {orders.map((o: any) => (
                  <div key={o.id} className="glass rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{o.product_name || "Produit inconnu"}</p>
                      <p className="text-white/40 text-xs mt-0.5">{o.firstname} {o.lastname} · {o.email} · {o.phone}</p>
                      {o.payment_method && <p className="text-white/20 text-xs mt-0.5">{o.payment_method}</p>}
                      {o.affiliate_code && <span className="badge badge-red text-[10px] mt-1">ref: {o.affiliate_code}</span>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`badge ${o.status === "paid" ? "badge-green" : o.status === "pending" ? "badge-yellow" : "badge-red"}`}>{o.status}</span>
                      <select
                        value={o.status}
                        onChange={(e) => setOrderStatus(o.id, e.target.value)}
                        className="text-xs bg-white/[0.04] border border-white/10 rounded-lg px-2 py-1 text-white/60 focus:outline-none focus:border-red-500"
                      >
                        <option value="pending">pending</option>
                        <option value="paid">paid</option>
                        <option value="cancelled">cancelled</option>
                        <option value="refunded">refunded</option>
                      </select>
                    </div>
                  </div>
                ))}
                {orders.length === 0 && (
                  <div className="glass rounded-2xl p-12 text-center text-white/20">
                    <ShoppingCart size={36} className="mx-auto mb-3 opacity-30" />
                    <p>Aucune commande</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ NOTIFICATIONS ═══ */}
          {menu === "notifications" && (
            <div className="fade-in">
              <p className="text-white/30 text-sm mb-6">Activité récente de la plateforme</p>
              <div className="space-y-3">
                {orders.map((o: any) => (
                  <div key={o.id} className="glass rounded-xl p-4 flex items-start gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${o.status === "paid" ? "bg-green-500/20" : "bg-yellow-500/20"}`}>
                      {o.status === "paid" ? <Check size={14} className="text-green-400" /> : <AlertCircle size={14} className="text-yellow-400" />}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium">
                        {o.status === "paid" ? "💳 Paiement confirmé" : "🛒 Nouvelle commande"}
                      </p>
                      <p className="text-white/30 text-xs mt-0.5">
                        {o.product_name} · {o.email}
                        {o.affiliate_code && ` · ref: ${o.affiliate_code}`}
                      </p>
                    </div>
                    <span className={`badge shrink-0 ${o.status === "paid" ? "badge-green" : "badge-yellow"}`}>{o.status}</span>
                  </div>
                ))}
                {orders.length === 0 && (
                  <div className="glass rounded-2xl p-12 text-center text-white/20">
                    <Bell size={36} className="mx-auto mb-3 opacity-30" />
                    <p>Aucune notification</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ PAIEMENTS ═══ */}
          {menu === "payments" && (
            <div className="fade-in">
              <p className="text-white/30 text-sm mb-6">Suivi des paiements</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                {[
                  { label: "Total encaissé", value: `${totalRevenue} FCFA`, color: "text-green-400" },
                  { label: "En attente validation", value: `${pendingOrders} commandes`, color: "text-yellow-400" },
                  { label: "Moovmoney", value: `${orders.filter((o: any) => o.payment_method?.includes("Moovmoney")).length} tx`, color: "text-blue-400" },
                ].map((s) => (
                  <div key={s.label} className="glass rounded-[18px] p-5">
                    <p className="text-white/40 text-xs mb-1">{s.label}</p>
                    <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                  </div>
                ))}
              </div>
              <h3 className="text-white/50 text-xs uppercase tracking-wider mb-3">Détail transactions</h3>
              <div className="space-y-2">
                {orders.map((o: any) => (
                  <div key={o.id} className="glass rounded-xl p-4 flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${o.status === "paid" ? "bg-green-500/20" : "bg-yellow-500/20"}`}>
                      <CreditCard size={13} className={o.status === "paid" ? "text-green-400" : "text-yellow-400"} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{o.product_name}</p>
                      <p className="text-white/30 text-xs">{o.payment_method?.split("(")[0]?.trim() || "—"} · ref: {o.payment_reference || "—"}</p>
                    </div>
                    <span className={`badge shrink-0 ${o.status === "paid" ? "badge-green" : "badge-yellow"}`}>{o.status}</span>
                  </div>
                ))}
                {orders.length === 0 && <p className="text-white/20 text-sm text-center py-8">Aucune transaction</p>}
              </div>
            </div>
          )}

          {/* ═══ PARAMÈTRES ═══ */}
          {menu === "settings" && (
            <div className="fade-in max-w-lg">
              <p className="text-white/30 text-sm mb-6">Configuration de la plateforme</p>

              <div className="glass rounded-2xl p-6 mb-5">
                <h3 className="font-semibold mb-1">Taux de commission global</h3>
                <p className="text-white/30 text-xs mb-4">Appliqué à tous les nouveaux affiliés</p>
                <div className="flex items-center gap-3 mb-4">
                  <input
                    type="number"
                    className="input mb-0 w-24"
                    value={commissionRate}
                    min={1}
                    max={100}
                    onChange={(e) => setCommissionRate(Number(e.target.value))}
                  />
                  <span className="text-white/50 text-sm">%</span>
                </div>
                <button onClick={saveCommissionRate} className="btn-red text-sm px-5 py-2.5 h-auto rounded-xl">
                  Enregistrer
                </button>
              </div>

              <div className="glass rounded-2xl p-6 mb-5">
                <h3 className="font-semibold mb-1">Statistiques plateforme</h3>
                <p className="text-white/30 text-xs mb-4">Données globales</p>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: "Affiliés", value: users.length },
                    { label: "Produits", value: products.length },
                    { label: "Commandes", value: orders.length },
                    { label: "Payées", value: paidOrders },
                  ].map((s) => (
                    <div key={s.label} className="bg-white/[0.03] rounded-xl p-3">
                      <p className="text-white/30 text-xs">{s.label}</p>
                      <p className="text-lg font-bold text-white">{s.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="glass rounded-2xl p-6 border border-red-500/20">
                <div className="flex items-center gap-2 mb-4">
                  <AlertCircle size={16} className="text-red-400" />
                  <h3 className="font-semibold">Zone dangereuse</h3>
                </div>
                <button
                  onClick={() => { if (confirm("Réinitialiser l'accès admin ?")) { localStorage.removeItem("admin"); navigate("/"); } }}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 text-sm transition"
                >
                  <LogOut size={14} /> Déconnexion admin
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
