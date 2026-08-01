import { View, type ViewProps } from "react-native";

type LinearGradientProps = ViewProps & {
  colors: string[];
  locations?: number[];
  start?: { x: number; y: number };
  end?: { x: number; y: number };
};

export function LinearGradient({ colors, style, ...props }: LinearGradientProps) {
  return (
    <View
      {...props}
      style={[
        style,
        {
          backgroundImage: `linear-gradient(135deg, ${colors.join(", ")})`,
        } as any,
      ]}
    />
  );
}
