import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useLocation } from "wouter";
import {
  LayoutDashboard,
  Wallet,
  Users,
  Package,
  ShoppingCart,
  Bell,
  Settings,
  CreditCard,
  Plus,
  Trash,
  Edit,
  Lock,
} from "lucide-react";

export default function AdminPage() {
  const [, navigate] = useLocation();
  const [menu, setMenu] = useState("dashboard");
  const [products, setProducts] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [editProduct, setEditProduct] = useState<any>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [product, setProduct] = useState({
    name: "",
    description: "",
    price: "",
    promo_price: "",
    image_url: "",
  });
  const [image, setImage] = useState<File | null>(null);

  useEffect(() => {
    if (localStorage.getItem("admin") !== "true") {
      navigate("/admin-login");
      return;
    }
    load();
  }, []);

  async function load() {
    const { data: p } = await supabase.from("products").select("*");
    const { data: u } = await supabase.from("profiles").select("*");
    const { data: o } = await supabase.from("orders").select("*");
    setProducts(p || []);
    setUsers(u || []);
    setOrders(o || []);
  }

  async function uploadImage() {
    if (!image) return "";
    const fileName = `product-${Date.now()}.${image.name.split(".").pop()}`;
    const { error } = await supabase.storage
      .from("products")
      .upload(fileName, image);
    if (error) return "";
    const { data } = supabase.storage.from("products").getPublicUrl(fileName);
    return data.publicUrl;
  }

  async function saveProduct() {
    let img = product.image_url;
    if (image) {
      img = await uploadImage();
    }

    if (editProduct) {
      await supabase
        .from("products")
        .update({ ...product, image_url: img })
        .eq("id", editProduct.id);
    } else {
      await supabase.from("products").insert({
        ...product,
        image_url: img,
        active: true,
        affiliate_link: "lj-" + Date.now(),
      });
    }

    setShowAdd(false);
    setEditProduct(null);
    load();
  }

  async function deleteProduct(id: string) {
    await supabase.from("products").delete().eq("id", id);
    load();
  }

  async function toggleProduct(p: any) {
    await supabase.from("products").update({ active: !p.active }).eq("id", p.id);
    load();
  }

  async function resetPassword(id: string) {
    const pass = prompt("Nouveau mot de passe");
    if (!pass) return;
    await fetch("/api/admin/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: id, password: pass }),
    });
    alert("Mot de passe modifié");
  }

  async function deleteUser(id: string) {
    await supabase.from("profiles").delete().eq("id", id);
    load();
  }

  return (
    <div className="min-h-screen bg-black text-white flex">
      {/* MENU */}
      <aside className="w-72 border-r border-red-500/20 p-6">
        <h1 className="text-3xl font-black mb-10">
          LJ<span className="text-red-500">AFFILIATE</span>
        </h1>

        <MenuItem icon={<LayoutDashboard />} text="Dashboard" click={() => setMenu("dashboard")} />
        <MenuItem icon={<Wallet />} text="Revenus" click={() => setMenu("revenus")} />
        <MenuItem icon={<ShoppingCart />} text="Ventes" click={() => setMenu("ventes")} />
        <MenuItem icon={<Users />} text="Affiliés" click={() => setMenu("users")} />
        <MenuItem icon={<Package />} text="Produits" click={() => setMenu("products")} />
        <MenuItem icon={<ShoppingCart />} text="Commandes" click={() => setMenu("orders")} />
        <MenuItem icon={<Bell />} text="Notifications" click={() => setMenu("notifications")} />
        <MenuItem icon={<CreditCard />} text="Paiements" click={() => setMenu("payments")} />
        <MenuItem icon={<Settings />} text="Paramètres" click={() => setMenu("settings")} />
      </aside>

      <main className="flex-1 p-10">
        {/* DASHBOARD */}
        {menu === "dashboard" && (
          <>
            <h1 className="text-4xl font-bold mb-8">Revenus plateforme</h1>
            <div className="grid grid-cols-4 gap-6">
              <StatCard title="Revenus" value="0 FCFA" />
              <StatCard title="Ventes" value={orders.length} />
              <StatCard title="Affiliés" value={users.length} />
              <StatCard title="Produits actifs" value={products.length} />
            </div>
          </>
        )}

        {/* PRODUCTS */}
        {menu === "products" && (
          <>
            <div className="flex justify-between mb-8">
              <h1 className="text-3xl">Gestion Produits</h1>
              <button
                onClick={() => setShowAdd(true)}
                className="bg-red-600 px-5 py-3 rounded-xl flex gap-2"
              >
                <Plus /> Ajouter produit
              </button>
            </div>

            {(showAdd || editProduct) && (
              <div className="bg-white/5 p-6 rounded-2xl space-y-4 mb-8">
                <input
                  className="input"
                  placeholder="Nom produit"
                  value={product.name}
                  onChange={(e) => setProduct({ ...product, name: e.target.value })}
                />
                <textarea
                  className="input"
                  placeholder="Description"
                  value={product.description}
                  onChange={(e) => setProduct({ ...product, description: e.target.value })}
                />
                <input
                  className="input"
                  placeholder="Prix"
                  value={product.price}
                  onChange={(e) => setProduct({ ...product, price: e.target.value })}
                />
                <input
                  className="input"
                  placeholder="Prix promotion"
                  value={product.promo_price}
                  onChange={(e) => setProduct({ ...product, promo_price: e.target.value })}
                />
                <input type="file" onChange={(e) => setImage(e.target.files?.[0] || null)} />
                <button onClick={saveProduct} className="bg-red-600 px-5 py-3 rounded-xl">
                  Enregistrer
                </button>
              </div>
            )}

            <div className="space-y-4">
              {products.map((p) => (
                <div key={p.id} className="bg-white/5 p-5 rounded-2xl flex justify-between items-center">
                  <div>
                    <p className="font-bold">{p.name}</p>
                    <p className="text-gray-400">{p.price} FCFA</p>
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={() => {
                        setEditProduct(p);
                        setProduct(p);
                      }}
                      className="bg-blue-600 px-3 py-2 rounded-xl"
                    >
                      <Edit size={16} />
                    </button>
                    <button
                      onClick={() => toggleProduct(p)}
                      className={`px-3 py-2 rounded-xl ${p.active ? "bg-green-600" : "bg-gray-600"}`}
                    >
                      {p.active ? "Actif" : "Inactif"}
                    </button>
                    <button
                      onClick={() => deleteProduct(p.id)}
                      className="bg-red-700 px-3 py-2 rounded-xl"
                    >
                      <Trash size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* USERS */}
        {menu === "users" && (
          <div>
            <h1 className="text-3xl mb-8">Affiliés</h1>
            <div className="space-y-4">
              {users.map((u) => (
                <div key={u.id} className="bg-white/5 p-5 rounded-2xl flex justify-between items-center">
                  <div>
                    <p className="font-bold">{u.username}</p>
                    <p className="text-gray-400 text-sm">{u.email}</p>
                    <p className="text-red-400 text-sm">Code: {u.affiliate_code}</p>
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={() => resetPassword(u.id)}
                      className="bg-yellow-600 px-3 py-2 rounded-xl"
                    >
                      <Lock size={16} />
                    </button>
                    <button
                      onClick={() => deleteUser(u.id)}
                      className="bg-red-700 px-3 py-2 rounded-xl"
                    >
                      <Trash size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {menu === "orders" && (
          <div>
            <h1 className="text-3xl">Commandes</h1>
            {orders.map((o) => (
              <p key={o.id} className="p-4 border-b border-white/10">
                {o.email} - {o.status}
              </p>
            ))}
          </div>
        )}

        {menu === "notifications" && (
          <div className="text-xl space-y-5">
            <p>Nouvelle commande reçue</p>
            <p>Paiement validé</p>
            <p>Paiement refusé</p>
          </div>
        )}
      </main>
    </div>
  );
}

function MenuItem({ icon, text, click }: any) {
  return (
    <button
      onClick={click}
      className="w-full flex gap-3 items-center p-4 rounded-xl hover:bg-red-500/10"
    >
      {icon}
      {text}
    </button>
  );
}

function StatCard({ title, value }: any) {
  return (
    <div className="bg-white/5 border border-red-500/20 rounded-2xl p-6">
      <p className="text-gray-400">{title}</p>
      <h2 className="text-3xl font-bold">{value}</h2>
    </div>
  );
}
