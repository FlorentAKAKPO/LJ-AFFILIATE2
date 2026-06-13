import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  RefreshControl,
  Modal,
  TextInput,
  ActivityIndicator,
  Platform,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/auth";
import { useColors } from "@/hooks/useColors";
import AsyncStorage from "@react-native-async-storage/async-storage";

interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  category?: string;
  image_url?: string;
}

export default function ProductsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const loadProducts = useCallback(async () => {
    const { data } = await supabase.from("products").select("*");
    setProducts(data || []);
    setLoading(false);
  }, []);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadProducts();
    setRefreshing(false);
  };

  const openCheckout = (product: Product) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedProduct(product);
    setCheckoutOpen(true);
  };

  const s = styles(colors, insets);

  if (loading) {
    return (
      <View style={[s.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return (
    <View style={s.container}>
      <View style={s.glow} />

      <FlatList
        data={products}
        keyExtractor={(item) => item.id}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        scrollEnabled={products.length > 0}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        ListHeaderComponent={
          <View style={s.listHeader}>
            <Text style={s.title}>Produits Digitaux</Text>
            <Text style={s.subtitle}>{products.length} produits disponibles</Text>
          </View>
        }
        ListEmptyComponent={
          <View style={s.empty}>
            <Feather name="package" size={48} color={colors.mutedForeground} />
            <Text style={s.emptyText}>Aucun produit disponible</Text>
          </View>
        }
        renderItem={({ item }) => (
          <ProductCard product={item} onBuy={() => openCheckout(item)} colors={colors} />
        )}
      />

      {checkoutOpen && selectedProduct && (
        <CheckoutModal
          product={selectedProduct}
          userId={user?.id}
          onClose={() => { setCheckoutOpen(false); setSelectedProduct(null); }}
          colors={colors}
        />
      )}
    </View>
  );
}

function ProductCard({ product, onBuy, colors }: { product: Product; onBuy: () => void; colors: ReturnType<typeof useColors> }) {
  const s = StyleSheet.create({
    card: {
      backgroundColor: colors.card,
      borderRadius: colors.radius,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 18,
      marginBottom: 14,
      marginHorizontal: 20,
    },
    topRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 10,
    },
    badge: {
      backgroundColor: colors.primary,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 20,
    },
    badgeText: {
      color: "#fff",
      fontSize: 11,
      fontWeight: "600" as const,
      fontFamily: "Inter_600SemiBold",
    },
    price: {
      color: colors.primary,
      fontSize: 16,
      fontWeight: "700" as const,
      fontFamily: "Inter_700Bold",
    },
    name: {
      fontSize: 17,
      fontWeight: "700" as const,
      color: colors.foreground,
      fontFamily: "Inter_700Bold",
      marginBottom: 6,
    },
    desc: {
      fontSize: 13,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      lineHeight: 19,
      marginBottom: 14,
    },
    btn: {
      backgroundColor: colors.primary,
      paddingVertical: 13,
      borderRadius: 12,
      alignItems: "center",
    },
    btnText: {
      color: "#fff",
      fontSize: 14,
      fontWeight: "600" as const,
      fontFamily: "Inter_600SemiBold",
    },
  });

  return (
    <View style={s.card}>
      <View style={s.topRow}>
        <View style={s.badge}>
          <Text style={s.badgeText}>{product.category || "Digital"}</Text>
        </View>
        <Text style={s.price}>{product.price} FCFA</Text>
      </View>
      <Text style={s.name}>{product.name}</Text>
      <Text style={s.desc} numberOfLines={3}>{product.description}</Text>
      <TouchableOpacity style={s.btn} onPress={onBuy} testID={`buy-btn-${product.id}`}>
        <Text style={s.btnText}>Acheter le produit</Text>
      </TouchableOpacity>
    </View>
  );
}

function CheckoutModal({
  product,
  userId,
  onClose,
  colors,
}: {
  product: Product;
  userId?: string;
  onClose: () => void;
  colors: ReturnType<typeof useColors>;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const insets = useSafeAreaInsets();

  const submit = async () => {
    if (!name || !email) {
      Alert.alert("Erreur", "Nom et email requis.");
      return;
    }
    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const affiliateCode = await AsyncStorage.getItem("affiliate_code");

    const { error } = await supabase.from("orders").insert({
      product_id: product.id,
      customer_name: name,
      customer_email: email,
      customer_phone: phone,
      affiliate_code: affiliateCode,
      user_id: userId,
    });

    setLoading(false);
    if (error) {
      Alert.alert("Erreur", "Une erreur est survenue.");
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Commande confirmée !", "Votre commande a été enregistrée.", [
        { text: "OK", onPress: onClose },
      ]);
    }
  };

  const s = StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.85)",
      justifyContent: "flex-end",
    },
    sheet: {
      backgroundColor: colors.card,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 24,
      paddingBottom: insets.bottom + 24 + (Platform.OS === "web" ? 34 : 0),
    },
    handle: {
      width: 40,
      height: 4,
      backgroundColor: colors.muted,
      borderRadius: 2,
      alignSelf: "center",
      marginBottom: 20,
    },
    closeRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 4,
    },
    title: {
      fontSize: 18,
      fontWeight: "700" as const,
      color: colors.foreground,
      fontFamily: "Inter_700Bold",
    },
    productName: {
      fontSize: 14,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      marginBottom: 20,
    },
    price: {
      fontSize: 22,
      fontWeight: "700" as const,
      color: colors.primary,
      fontFamily: "Inter_700Bold",
      marginBottom: 20,
    },
    input: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 13,
      color: colors.foreground,
      fontSize: 15,
      marginBottom: 12,
      fontFamily: "Inter_400Regular",
    },
    btn: {
      backgroundColor: colors.primary,
      paddingVertical: 16,
      borderRadius: 12,
      alignItems: "center",
      marginTop: 4,
    },
    btnText: {
      color: "#fff",
      fontSize: 16,
      fontWeight: "600" as const,
      fontFamily: "Inter_600SemiBold",
    },
  });

  return (
    <Modal visible animationType="slide" transparent>
      <View style={s.overlay}>
        <View style={s.sheet}>
          <View style={s.handle} />
          <View style={s.closeRow}>
            <Text style={s.title}>Commander</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>
          <Text style={s.productName}>{product.name}</Text>
          <Text style={s.price}>{product.price} FCFA</Text>

          <TextInput style={s.input} placeholder="Nom complet" placeholderTextColor={colors.mutedForeground} value={name} onChangeText={setName} />
          <TextInput style={s.input} placeholder="Email" placeholderTextColor={colors.mutedForeground} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
          <TextInput style={s.input} placeholder="Téléphone (optionnel)" placeholderTextColor={colors.mutedForeground} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

          <TouchableOpacity style={[s.btn, loading && { opacity: 0.6 }]} onPress={submit} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Confirmer la commande</Text>}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: { top: number; bottom: number }) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    glow: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: 300,
      backgroundColor: "transparent",
      shadowColor: colors.primary,
      shadowOpacity: 0.12,
      shadowRadius: 80,
      shadowOffset: { width: 0, height: 0 },
    },
    list: {
      paddingTop: insets.top + (Platform.OS === "web" ? 67 : 16),
      paddingBottom: 100 + (Platform.OS === "web" ? 34 : 0),
    },
    listHeader: {
      paddingHorizontal: 20,
      marginBottom: 20,
    },
    title: {
      fontSize: 26,
      fontWeight: "700" as const,
      color: colors.foreground,
      fontFamily: "Inter_700Bold",
    },
    subtitle: {
      fontSize: 14,
      color: colors.mutedForeground,
      marginTop: 4,
      fontFamily: "Inter_400Regular",
    },
    empty: {
      alignItems: "center",
      paddingTop: 80,
      gap: 12,
    },
    emptyText: {
      fontSize: 16,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
    },
  });
