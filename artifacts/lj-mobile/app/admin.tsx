import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  RefreshControl,
  Platform,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { supabase } from "@/lib/supabase";
import { useColors } from "@/hooks/useColors";

interface AdminStats {
  total_users: number;
  total_orders: number;
  total_revenue: number;
}

interface AffiliateRow {
  id: string;
  username: string;
  affiliate_code: string;
  total_revenue?: number;
  total_orders?: number;
  commission_rate?: number;
}

export default function AdminScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [stats, setStats] = useState<AdminStats>({ total_users: 0, total_orders: 0, total_revenue: 0 });
  const [affiliates, setAffiliates] = useState<AffiliateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [{ count: userCount }, { count: orderCount }, { data: profiles }] = await Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("orders").select("id", { count: "exact", head: true }),
      supabase.from("profiles").select("id,username,affiliate_code,total_revenue,total_orders,commission_rate").limit(50),
    ]);

    const totalRev = (profiles || []).reduce((s: number, p: AffiliateRow) => s + (p.total_revenue || 0), 0);
    setStats({ total_users: userCount || 0, total_orders: orderCount || 0, total_revenue: totalRev });
    setAffiliates(profiles || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const handleSignOut = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await supabase.auth.signOut();
    router.replace("/admin-login");
  };

  const s = styles(colors, insets);

  if (loading) {
    return (
      <View style={[s.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const statCards = [
    { label: "Affiliés", value: String(stats.total_users), icon: "users" as const },
    { label: "Commandes", value: String(stats.total_orders), icon: "shopping-bag" as const },
    { label: "Revenus", value: `${stats.total_revenue} FCFA`, icon: "trending-up" as const },
  ];

  return (
    <View style={s.container}>
      <View style={s.glow} />
      <FlatList
        data={affiliates}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        contentContainerStyle={s.content}
        ListHeaderComponent={
          <>
            <View style={s.header}>
              <View>
                <Text style={s.title}>Admin</Text>
                <Text style={s.subtitle}>Dashboard administrateur</Text>
              </View>
              <TouchableOpacity onPress={handleSignOut} testID="admin-signout-btn">
                <Feather name="log-out" size={22} color={colors.primary} />
              </TouchableOpacity>
            </View>

            <View style={s.statsRow}>
              {statCards.map((c) => (
                <View key={c.label} style={s.statCard}>
                  <Feather name={c.icon} size={16} color={colors.primary} />
                  <Text style={s.statValue}>{c.value}</Text>
                  <Text style={s.statLabel}>{c.label}</Text>
                </View>
              ))}
            </View>

            <Text style={s.sectionTitle}>Affiliés</Text>
          </>
        }
        ListEmptyComponent={
          <View style={s.empty}>
            <Feather name="users" size={40} color={colors.mutedForeground} />
            <Text style={s.emptyText}>Aucun affilié</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={s.row}>
            <View style={s.rowAvatar}>
              <Text style={s.rowAvatarText}>{item.username?.[0]?.toUpperCase() || "?"}</Text>
            </View>
            <View style={s.rowInfo}>
              <Text style={s.rowName}>{item.username}</Text>
              <Text style={s.rowCode}>ref={item.affiliate_code}</Text>
            </View>
            <View style={s.rowStats}>
              <Text style={s.rowRevenue}>{item.total_revenue || 0} FCFA</Text>
              <Text style={s.rowOrders}>{item.total_orders || 0} ventes</Text>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = (colors: ReturnType<typeof useColors>, insets: { top: number; bottom: number }) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    glow: {
      position: "absolute", top: 0, left: 0, right: 0, height: 300,
      backgroundColor: "transparent", shadowColor: colors.primary,
      shadowOpacity: 0.15, shadowRadius: 80, shadowOffset: { width: 0, height: 0 },
    },
    content: {
      paddingHorizontal: 20,
      paddingTop: insets.top + (Platform.OS === "web" ? 67 : 16),
      paddingBottom: 40 + (Platform.OS === "web" ? 34 : 0),
    },
    header: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20,
    },
    title: { fontSize: 26, fontWeight: "700" as const, color: colors.foreground, fontFamily: "Inter_700Bold" },
    subtitle: { fontSize: 13, color: colors.mutedForeground, marginTop: 2, fontFamily: "Inter_400Regular" },
    statsRow: { flexDirection: "row", gap: 10, marginBottom: 24 },
    statCard: {
      flex: 1, backgroundColor: colors.card, borderRadius: colors.radius,
      borderWidth: 1, borderColor: colors.border, padding: 14, gap: 4,
    },
    statValue: { fontSize: 16, fontWeight: "700" as const, color: colors.foreground, fontFamily: "Inter_700Bold" },
    statLabel: { fontSize: 11, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
    sectionTitle: {
      fontSize: 17, fontWeight: "700" as const, color: colors.foreground,
      fontFamily: "Inter_700Bold", marginBottom: 12,
    },
    empty: { alignItems: "center", paddingTop: 40, gap: 10 },
    emptyText: { fontSize: 15, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
    row: {
      flexDirection: "row", alignItems: "center", backgroundColor: colors.card,
      borderRadius: 12, borderWidth: 1, borderColor: colors.border,
      padding: 14, marginBottom: 10, gap: 12,
    },
    rowAvatar: {
      width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary,
      alignItems: "center", justifyContent: "center",
    },
    rowAvatarText: { fontSize: 16, fontWeight: "700" as const, color: "#fff", fontFamily: "Inter_700Bold" },
    rowInfo: { flex: 1 },
    rowName: { fontSize: 14, fontWeight: "600" as const, color: colors.foreground, fontFamily: "Inter_600SemiBold" },
    rowCode: { fontSize: 12, color: colors.mutedForeground, marginTop: 2, fontFamily: "Inter_400Regular" },
    rowStats: { alignItems: "flex-end" },
    rowRevenue: { fontSize: 13, fontWeight: "600" as const, color: colors.primary, fontFamily: "Inter_600SemiBold" },
    rowOrders: { fontSize: 11, color: colors.mutedForeground, marginTop: 2, fontFamily: "Inter_400Regular" },
  });
