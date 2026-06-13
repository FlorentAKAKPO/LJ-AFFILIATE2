import { Redirect } from "expo-router";
import { useAuth } from "@/context/auth";

export default function IndexRedirect() {
  const { session, loading } = useAuth();
  if (loading) return null;
  if (session) return <Redirect href="/(tabs)" />;
  return <Redirect href="/auth" />;
}
