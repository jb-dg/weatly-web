import type { ComponentType } from "react";
import {
  FiArrowLeft,
  FiArrowRight,
  FiBookOpen,
  FiCalendar,
  FiCamera,
  FiCheck,
  FiChevronLeft,
  FiChevronRight,
  FiClipboard,
  FiCircle,
  FiEdit2,
  FiEdit3,
  FiExternalLink,
  FiEye,
  FiHome,
  FiImage,
  FiInfo,
  FiLink,
  FiList,
  FiLock,
  FiLogOut,
  FiMinusCircle,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiSearch,
  FiShoppingCart,
  FiTrash,
  FiTrash2,
  FiUser,
  FiX,
} from "react-icons/fi";
import { AiFillApple, AiOutlineGoogle } from "react-icons/ai";
import { StyleSheet, View, type StyleProp, type TextStyle } from "react-native";

type IconProps = {
  name: string;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
};

type SvgIcon = ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>;

const featherIcons = {
  "arrow-left": FiArrowLeft,
  "arrow-right": FiArrowRight,
  "book-open": FiBookOpen,
  calendar: FiCalendar,
  camera: FiCamera,
  check: FiCheck,
  "chevron-left": FiChevronLeft,
  "chevron-right": FiChevronRight,
  clipboard: FiClipboard,
  "edit-2": FiEdit2,
  "edit-3": FiEdit3,
  "external-link": FiExternalLink,
  eye: FiEye,
  home: FiHome,
  image: FiImage,
  info: FiInfo,
  link: FiLink,
  list: FiList,
  lock: FiLock,
  "log-out": FiLogOut,
  "minus-circle": FiMinusCircle,
  plus: FiPlus,
  "refresh-cw": FiRefreshCw,
  save: FiSave,
  search: FiSearch,
  "shopping-cart": FiShoppingCart,
  trash: FiTrash,
  "trash-2": FiTrash2,
  user: FiUser,
  x: FiX,
} satisfies Record<string, SvgIcon>;

const antDesignIcons = {
  apple: AiFillApple,
  google: AiOutlineGoogle,
} satisfies Record<string, SvgIcon>;

function renderIcon(
  icons: Record<string, SvgIcon>,
  { name, size = 18, color = "#2D2D2A", style }: IconProps,
) {
  const Icon = icons[name] ?? FiCircle;
  const flattened = StyleSheet.flatten(style) ?? {};

  return (
    <View
      aria-hidden
      style={[
        {
          width: size,
          height: size,
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        },
        flattened,
      ]}
    >
      <Icon size={size} color={color} strokeWidth={2} />
    </View>
  );
}

function FeatherIcon(props: IconProps) {
  return renderIcon(featherIcons, props);
}

function AntDesignIcon(props: IconProps) {
  return renderIcon(antDesignIcons, props);
}

FeatherIcon.glyphMap = featherIcons;
AntDesignIcon.glyphMap = antDesignIcons;

export const Feather = FeatherIcon;
export const AntDesign = AntDesignIcon;
