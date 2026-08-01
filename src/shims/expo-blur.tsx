import { View, type ViewProps } from "react-native";

type BlurViewProps = ViewProps & {
  intensity?: number;
  tint?: "light" | "dark" | "default";
};

export function BlurView({ intensity = 30, tint: _tint, style, ...props }: BlurViewProps) {
  return (
    <View
      {...props}
      style={[
        style,
        {
          backdropFilter: `blur(${Math.max(4, Math.round(intensity / 3))}px)`,
          WebkitBackdropFilter: `blur(${Math.max(4, Math.round(intensity / 3))}px)`,
        } as any,
      ]}
    />
  );
}
