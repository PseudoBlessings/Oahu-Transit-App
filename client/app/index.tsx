import { View } from "react-native";
import { Stack } from "expo-router";
import HoloPocket from "./holopocket";

export default function Index() {
  return (
    <>
      <Stack.Screen options={{ title: "Holo Pocket" }} />
    <View className="flex-1">
      <HoloPocket/>
    </View>
    </>
  );
}
