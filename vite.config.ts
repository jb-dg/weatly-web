import { defineConfig, loadEnv } from "vite";
import path from "node:path";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const expoPublic = {
    EXPO_PUBLIC_SUPABASE_URL:
      env.EXPO_PUBLIC_SUPABASE_URL ?? env.VITE_SUPABASE_URL ?? "",
    EXPO_PUBLIC_SUPABASE_ANON_KEY:
      env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_ANON_KEY ?? "",
    EXPO_PUBLIC_WEB_URL:
      env.EXPO_PUBLIC_WEB_URL ?? env.VITE_WEB_URL ?? "http://localhost:5173",
    NODE_ENV: mode,
  };

  return {
    resolve: {
      extensions: [
        ".web.tsx",
        ".web.ts",
        ".tsx",
        ".ts",
        ".web.jsx",
        ".web.js",
        ".jsx",
        ".js",
        ".json",
      ],
      alias: {
        "@": path.resolve(__dirname, "src"),
        "react-native": path.resolve(__dirname, "src/shims/react-native.tsx"),
        "expo-router": path.resolve(__dirname, "src/shims/expo-router.tsx"),
        "expo-blur": path.resolve(__dirname, "src/shims/expo-blur.tsx"),
        "expo-linear-gradient": path.resolve(
          __dirname,
          "src/shims/expo-linear-gradient.tsx",
        ),
        "expo-linking": path.resolve(__dirname, "src/shims/expo-linking.ts"),
        "expo-crypto": path.resolve(__dirname, "src/shims/expo-crypto.ts"),
        "expo-web-browser": path.resolve(
          __dirname,
          "src/shims/expo-web-browser.ts",
        ),
        "expo-apple-authentication": path.resolve(
          __dirname,
          "src/shims/expo-apple-authentication.ts",
        ),
        "expo-image-picker": path.resolve(
          __dirname,
          "src/shims/expo-image-picker.ts",
        ),
        "expo-image-manipulator": path.resolve(
          __dirname,
          "src/shims/expo-image-manipulator.ts",
        ),
        "@expo/vector-icons": path.resolve(
          __dirname,
          "src/shims/vector-icons.tsx",
        ),
        "@react-native-async-storage/async-storage": path.resolve(
          __dirname,
          "src/shims/async-storage.ts",
        ),
        "react-native-safe-area-context": path.resolve(
          __dirname,
          "src/shims/safe-area-context.tsx",
        ),
      },
    },
    define: {
      global: "globalThis",
      "process.env": JSON.stringify(expoPublic),
    },
  };
});
