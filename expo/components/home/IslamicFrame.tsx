/**
 * Exact 1:1 port of src/components/ui/IslamicFrame.tsx
 */
import React from "react";
import { View } from "react-native";

interface IslamicFrameProps {
  children: React.ReactNode;
  className?: string;
}

export const IslamicFrame: React.FC<IslamicFrameProps> = ({ children, className }) => (
  <View className={`relative items-center justify-center py-4 px-8 ${className ?? ""}`}>
    <View className="relative z-10">{children}</View>
  </View>
);

export default IslamicFrame;
