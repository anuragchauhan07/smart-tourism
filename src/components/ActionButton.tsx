import { Pressable, StyleSheet, Text } from "react-native";
import type { ReactNode } from "react";
import { AppIcon, colors } from "./Design";

export function ActionButton({
  title,
  onPress,
  variant = "primary",
  icon,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "light";
  icon?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === "primary" && styles.primary,
        variant === "secondary" && styles.secondary,
        variant === "light" && styles.light,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text
        style={[
          styles.label,
          variant === "light" && styles.lightLabel,
          variant === "secondary" && styles.secondaryLabel,
        ]}
      >
        {title}
      </Text>
      {icon ?? (variant === "primary" ? <AppIcon name="arrow" color="#FFFFFF" size={18} /> : null)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 54,
    paddingHorizontal: 20,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "space-between",
    flexDirection: "row",
    gap: 12,
  },
  primary: { backgroundColor: colors.green },
  secondary: { backgroundColor: colors.paleGreen },
  light: { backgroundColor: "#FFFFFF" },
  label: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  lightLabel: { color: colors.ink },
  secondaryLabel: { color: colors.green },
  pressed: { opacity: 0.84, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.55 },
});
