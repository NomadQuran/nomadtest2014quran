/**
 * Exact 1:1 port of src/components/layout/BackgroundLayer.tsx
 * Uses the default 'mosque' background image (mosque-interior.jpg) with the
 * 0.6 opacity Sage Cream veil (--custom-background: 140 15% 9% ≈ #141b16).
 */
import React from "react";
import { Image, StyleSheet, View } from "react-native";

const MOSQUE_BG = require("../../assets/backgrounds/mosque-interior.jpg");

export const HOME_COLORS = {
  background: "#141b16",
  bgOverlay: "rgba(20, 27, 22, 0.60)",
  card: "#1c261f",
  cardFrosted: "rgba(28, 38, 31, 0.95)",
  searchBg: "rgba(28, 38, 31, 0.90)",
  menuCardBg: "rgba(28, 38, 31, 0.55)",
  border: "#313f35",
  cardBorder: "rgba(49, 63, 53, 0.60)",
  foreground: "#e8e2d5",
  mutedForeground: "#ada490",
  primary: "#64906e",
  primarySoftBg: "rgba(100, 144, 110, 0.15)",
  primarySoftBorder: "rgba(100, 144, 110, 0.30)",
  primaryRevBg: "rgba(100, 144, 110, 0.18)",
  primaryForeground: "#f6f3ec",
  arabicName: "#81a88a",
  bookmarkIcon: "#9e9581",
  gold: "#ecb529",
  goldLight: "#efc043",
  goldGradStart: "#e8a835",
  goldGradEnd: "#c48216",
  destructive: "#b84444",
  destructiveSoftBg: "rgba(184, 68, 68, 0.12)",
} as const;

export const BackgroundLayer: React.FC = () => (
  <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image source={MOSQUE_BG} resizeMode="cover" style={StyleSheet.absoluteFill} />
    <View style={[StyleSheet.absoluteFill, { backgroundColor: HOME_COLORS.bgOverlay }]} />
  </View>
);

export default React.memo(BackgroundLayer);
