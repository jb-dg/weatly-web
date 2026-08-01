declare module "*.png" {
  const src: string;
  export default src;
}

declare module "react-native" {
  import type { ComponentType, ReactNode } from "react";

  export type StyleProp<T = any> = T | T[] | false | null | undefined;
  export type ViewStyle = Record<string, any>;
  export type TextStyle = Record<string, any>;
  export type ImageStyle = Record<string, any>;
  export type ViewProps = Record<string, any> & { children?: ReactNode };
  export type TextProps = Record<string, any> & { children?: ReactNode };

  export const View: ComponentType<ViewProps>;
  export const Text: ComponentType<TextProps>;
  export const Image: ComponentType<Record<string, any>>;
  export const ScrollView: ComponentType<Record<string, any>>;
  export const Pressable: ComponentType<Record<string, any>>;
  export const TextInput: ComponentType<Record<string, any>>;
  export const ActivityIndicator: ComponentType<Record<string, any>>;
  export const KeyboardAvoidingView: ComponentType<Record<string, any>>;
  export const Modal: ComponentType<Record<string, any>>;
  export const RefreshControl: ComponentType<Record<string, any>>;
  export const FlatList: ComponentType<Record<string, any>>;
  export const TouchableOpacity: ComponentType<Record<string, any>>;
  export const SafeAreaView: ComponentType<Record<string, any>>;
  export const StatusBar: ComponentType<Record<string, any>>;

  export const Alert: {
    alert: (
      title: string,
      message?: string,
      buttons?: Array<{
        text?: string;
        style?: "default" | "cancel" | "destructive";
        onPress?: () => void;
      }>,
    ) => void;
  };

  export const Platform: {
    OS: string;
    select: <T>(values: Record<string, T>) => T | undefined;
  };

  export const StyleSheet: {
    absoluteFillObject: Record<string, any>;
    create: <T extends Record<string, any>>(styles: T) => T;
    flatten: (style: any) => any;
    compose: (style1: any, style2: any) => any;
    hairlineWidth: number;
    setStyleAttributePreprocessor?: (property: string, process: (value: any) => any) => void;
  };

  export const Animated: any;
  export const Easing: any;
  export const useWindowDimensions: () => { width: number; height: number };

  export const Linking: {
    openURL: (url: string) => Promise<void>;
  };
}
