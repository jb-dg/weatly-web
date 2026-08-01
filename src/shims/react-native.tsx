import React, {
  createElement,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export type StyleProp<T = CSSProperties> =
  | T
  | StyleProp<T>[]
  | false
  | null
  | undefined;
export type ViewStyle = CSSProperties & Record<string, any>;
export type TextStyle = CSSProperties & Record<string, any>;
export type ImageStyle = CSSProperties & Record<string, any>;
export type ViewProps = Record<string, any> & { children?: ReactNode };
export type TextProps = Record<string, any> & { children?: ReactNode };

type AnimatedScalar = {
  __animatedValue: true;
  getValue: () => number;
};

const isAnimatedScalar = (value: unknown): value is AnimatedScalar =>
  typeof value === "object" &&
  value !== null &&
  "__animatedValue" in value &&
  typeof (value as AnimatedScalar).getValue === "function";

const flattenStyle = (style: StyleProp<any>): Record<string, any> => {
  if (!style) return {};
  if (Array.isArray(style)) {
    return style.reduce(
      (acc, item) => ({ ...acc, ...flattenStyle(item) }),
      {} as Record<string, any>,
    );
  }
  return style;
};

const toCssStyle = (style: StyleProp<any>): CSSProperties => {
  const flat = flattenStyle(style);
  const css: Record<string, any> = {};
  const transforms: string[] = [];

  Object.entries(flat).forEach(([key, value]) => {
    if (value == null || value === false) return;

    if (key === "transform" && Array.isArray(value)) {
      value.forEach((entry) => {
        Object.entries(entry).forEach(([name, transformValue]) => {
          const resolved = isAnimatedScalar(transformValue)
            ? transformValue.getValue()
            : transformValue;
          if (name === "translateY" && typeof resolved === "number") {
            transforms.push(`translateY(${resolved}px)`);
          } else if (name === "translateX" && typeof resolved === "number") {
            transforms.push(`translateX(${resolved}px)`);
          } else if (name === "scale") {
            transforms.push(`scale(${resolved})`);
          } else if (name === "rotate") {
            transforms.push(`rotate(${resolved})`);
          }
        });
      });
      return;
    }

    if (key === "shadowColor" || key === "shadowOpacity" || key === "shadowRadius") {
      return;
    }

    if (key === "shadowOffset" || key === "elevation") {
      return;
    }

    if (key === "pointerEvents") {
      css.pointerEvents = value === "none" ? "none" : "auto";
      return;
    }

    if (isAnimatedScalar(value)) {
      css[key] = value.getValue();
      return;
    }

    css[key] = value;
  });

  if (transforms.length) {
    css.transform = transforms.join(" ");
  }

  if (css.display == null && css.flexDirection != null) {
    css.display = "flex";
  }

  return css as CSSProperties;
};

const splitCommonProps = (props: Record<string, any>) => {
  const {
    style,
    children,
    accessibilityLabel,
    accessibilityRole,
    pointerEvents,
    testID,
    numberOfLines,
    ...rest
  } = props;

  return {
    style,
    children,
    numberOfLines,
    domProps: {
      ...rest,
      "aria-label": accessibilityLabel,
      role: accessibilityRole,
      "data-testid": testID,
      style: toCssStyle([style, pointerEvents ? { pointerEvents } : null]),
    },
  };
};

export function View(props: ViewProps) {
  const { children, domProps } = splitCommonProps(props);
  return <div {...domProps}>{children}</div>;
}

export function Text(props: TextProps) {
  const { children, numberOfLines, domProps } = splitCommonProps(props);
  const style: CSSProperties =
    numberOfLines != null
      ? {
          ...domProps.style,
          overflow: "hidden",
          display: "-webkit-box",
          WebkitLineClamp: numberOfLines,
          WebkitBoxOrient: "vertical",
        } as CSSProperties
      : domProps.style;

  return (
    <span {...domProps} style={style}>
      {children}
    </span>
  );
}

export function Image({ source, resizeMode, style, ...props }: Record<string, any>) {
  const src = typeof source === "string" ? source : source?.uri;
  return (
    <img
      {...props}
      src={src}
      style={{
        ...toCssStyle(style),
        objectFit: resizeMode === "contain" ? "contain" : "cover",
      }}
    />
  );
}

export function Pressable({
  children,
  disabled,
  onPress,
  onPressIn,
  onPressOut,
  style,
  ...props
}: Record<string, any>) {
  const [pressed, setPressed] = useState(false);
  const resolvedStyle =
    typeof style === "function" ? style({ pressed }) : style;
  const { domProps } = splitCommonProps({
    ...props,
    style: [
      {
        display: "flex",
        cursor: disabled ? "default" : "pointer",
        border: 0,
        background: "transparent",
        padding: 0,
        color: "inherit",
        textAlign: "inherit",
      },
      resolvedStyle,
    ],
  });

  return (
    <button
      {...domProps}
      type="button"
      disabled={disabled}
      onClick={disabled ? undefined : onPress}
      onPointerDown={(event) => {
        if (disabled) return;
        setPressed(true);
        onPressIn?.(event);
      }}
      onPointerUp={(event) => {
        if (disabled) return;
        setPressed(false);
        onPressOut?.(event);
      }}
      onPointerLeave={(event) => {
        if (disabled) return;
        setPressed(false);
        onPressOut?.(event);
      }}
    >
      {children}
    </button>
  );
}

export function TouchableOpacity(props: Record<string, any>) {
  return <Pressable {...props} />;
}

export function TextInput({
  value,
  onChangeText,
  placeholderTextColor,
  secureTextEntry,
  multiline,
  keyboardType,
  style,
  ...props
}: Record<string, any>) {
  const sharedProps = {
    ...props,
    value: value ?? "",
    placeholder: props.placeholder,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => onChangeText?.(event.target.value),
    style: toCssStyle([
      {
        border: 0,
        outline: "none",
        background: "transparent",
        color: "inherit",
        resize: "vertical",
      },
      style,
      placeholderTextColor ? ({ "--placeholder-color": placeholderTextColor } as any) : null,
    ]),
  };

  if (multiline) {
    return <textarea {...sharedProps} />;
  }

  return (
    <input
      {...sharedProps}
      type={secureTextEntry ? "password" : keyboardType === "email-address" ? "email" : "text"}
    />
  );
}

export function ScrollView({
  children,
  contentContainerStyle,
  showsVerticalScrollIndicator: _showsVerticalScrollIndicator,
  keyboardShouldPersistTaps: _keyboardShouldPersistTaps,
  refreshControl: _refreshControl,
  style,
  ...props
}: Record<string, any>) {
  return (
    <div {...splitCommonProps({ ...props, style }).domProps}>
      <div style={toCssStyle(contentContainerStyle)}>{children}</div>
    </div>
  );
}

export function KeyboardAvoidingView({ children, ...props }: Record<string, any>) {
  return <View {...props}>{children}</View>;
}

export function SafeAreaView({ children, edges: _edges, ...props }: Record<string, any>) {
  return <View {...props}>{children}</View>;
}

export function ActivityIndicator({ style, size = "small", color = "#BC6C25" }: Record<string, any>) {
  const dimension = size === "large" ? 32 : 20;
  return (
    <div
      style={{
        ...toCssStyle(style),
        width: dimension,
        height: dimension,
        borderRadius: "50%",
        border: `3px solid ${color}33`,
        borderTopColor: color,
        animation: "weatly-spin 0.8s linear infinite",
      }}
    />
  );
}

export function Modal({
  visible,
  children,
  transparent: _transparent,
  animationType: _animationType,
  onRequestClose: _onRequestClose,
}: Record<string, any>) {
  if (!visible) return null;
  return createPortal(children, document.body);
}

export function FlatList({
  data = [],
  renderItem,
  keyExtractor,
  ListHeaderComponent,
  ListFooterComponent,
  ListEmptyComponent,
  contentContainerStyle,
  style,
}: Record<string, any>) {
  const items = data as unknown[];
  const renderSlot = (slot: unknown): ReactNode => {
    if (!slot) return null;
    return typeof slot === "function"
      ? createElement(slot as any)
      : (slot as ReactNode);
  };

  return (
    <div style={toCssStyle(style)}>
      <div style={toCssStyle(contentContainerStyle)}>
        {renderSlot(ListHeaderComponent)}
        {items.length
          ? items.map((item, index) => (
              <React.Fragment key={keyExtractor?.(item, index) ?? index}>
                {renderItem?.({ item, index })}
              </React.Fragment>
            ))
          : renderSlot(ListEmptyComponent)}
        {renderSlot(ListFooterComponent)}
      </div>
    </div>
  );
}

export function RefreshControl() {
  return null;
}

export function StatusBar() {
  return null;
}

export const Alert = {
  alert(
    title: string,
    message?: string,
    buttons?: Array<{ text?: string; onPress?: () => void; style?: string }>,
  ) {
    const destructive = buttons?.find((button) => button.style === "destructive");
    const defaultButton =
      destructive ?? buttons?.find((button) => button.style !== "cancel");

    if (!buttons?.length) {
      window.alert(message ? `${title}\n\n${message}` : title);
      return;
    }

    if (window.confirm(message ? `${title}\n\n${message}` : title)) {
      defaultButton?.onPress?.();
    }
  },
};

export const Linking = {
  async openURL(url: string) {
    window.open(url, "_blank", "noopener,noreferrer");
  },
};

export const Platform = {
  OS: "web",
  select<T>(values: Record<string, T>) {
    return values.web ?? values.default;
  },
};

export const StyleSheet = {
  absoluteFillObject: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  hairlineWidth: 1,
  create<T extends Record<string, any>>(styles: T) {
    return styles;
  },
  flatten: flattenStyle,
  compose(style1: any, style2: any) {
    return [style1, style2];
  },
  setStyleAttributePreprocessor() {
    return undefined;
  },
};

class AnimatedValue implements AnimatedScalar {
  __animatedValue = true as const;
  private value: number;

  constructor(value: number) {
    this.value = value;
  }

  getValue() {
    return this.value;
  }

  setValue(value: number) {
    this.value = value;
  }

  stopAnimation() {
    return undefined;
  }

  interpolate({
    inputRange,
    outputRange,
  }: {
    inputRange: number[];
    outputRange: Array<number | string>;
  }) {
    const firstInput = inputRange[0] ?? 0;
    const lastInput = inputRange[inputRange.length - 1] ?? 1;
    const firstOutput = outputRange[0] ?? 0;
    const lastOutput = outputRange[outputRange.length - 1] ?? firstOutput;
    const progress =
      lastInput === firstInput
        ? 0
        : (this.value - firstInput) / (lastInput - firstInput);
    const value =
      typeof firstOutput === "number" && typeof lastOutput === "number"
        ? firstOutput + (lastOutput - firstOutput) * progress
        : progress > 0.5
          ? lastOutput
          : firstOutput;

    return {
      __animatedValue: true as const,
      getValue: () => value as number,
    };
  }
}

const immediateAnimation = (run?: () => void) => ({
  start(callback?: (result: { finished: boolean }) => void) {
    run?.();
    callback?.({ finished: true });
  },
  stop() {
    return undefined;
  },
});

export const Animated = {
  Value: AnimatedValue,
  View,
  timing(value: AnimatedValue, config: { toValue: number }) {
    return immediateAnimation(() => value.setValue(config.toValue));
  },
  spring(value: AnimatedValue, config: { toValue: number }) {
    return immediateAnimation(() => value.setValue(config.toValue));
  },
  delay(ms: number) {
    return {
      start(callback?: (result: { finished: boolean }) => void) {
        window.setTimeout(() => callback?.({ finished: true }), ms);
      },
      stop() {
        return undefined;
      },
    };
  },
  sequence(animations: Array<ReturnType<typeof immediateAnimation>>) {
    return {
      start(callback?: (result: { finished: boolean }) => void) {
        let index = 0;
        const next = () => {
          const animation = animations[index];
          index += 1;
          if (!animation) {
            callback?.({ finished: true });
            return;
          }
          animation.start(next);
        };
        next();
      },
      stop() {
        return undefined;
      },
    };
  },
  parallel(animations: Array<ReturnType<typeof immediateAnimation>>) {
    return immediateAnimation(() => {
      animations.forEach((animation) => animation.start());
    });
  },
};

export const Easing = {
  cubic: "cubic",
  quad: "quad",
  bezier: () => "bezier",
  out: (value: unknown) => value,
  inOut: (value: unknown) => value,
};

export function useWindowDimensions() {
  const [size, setSize] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));

  useEffect(() => {
    const onResize = () =>
      setSize({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return useMemo(() => size, [size]);
}
