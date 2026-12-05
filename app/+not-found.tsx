import React from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { useTheme } from "@/context/ThemeContext";
import { useTr } from "@/hooks/useYou";

/** Not found (design v3: NotFound): a mistyped link or a page that moved. */
export default function NotFound() {
  const router = useRouter();
  const tr = useTr();
  const { colors } = useTheme();
  return (
    <Page testID="screen-not-found" leading="none" scroll={false} contentStyle={{ flex: 1 }}>
      <View style={{ flex: 1, justifyContent: "center" }}>
        <Icon name="compass" size={32} color={colors.brassSoft} />
        <Text variant="display" accessibilityRole="header" style={{ marginTop: 14 }}>
          {tr("Not on this path", "यह राह यहाँ नहीं जाती")}
        </Text>
        <Text variant="soft" style={{ marginTop: 8 }}>
          {tr(
            "That page or verse is not here. It may have moved, or the link was mistyped.",
            "वह पन्ना या श्लोक यहाँ नहीं है। शायद वह कहीं और चला गया, या लिंक में कोई चूक है।"
          )}
        </Text>
        <Button testID="not-found-today" style={{ marginTop: 24 }} label={tr("Back to Today", "आज पर लौटें")} onPress={() => router.replace("/(tabs)/home")} />
        <Button testID="not-found-search" variant="text" style={{ alignSelf: "center", marginTop: 4 }} label={tr("Search the Gita", "गीता में खोजें")} onPress={() => router.replace("/search")} />
      </View>
    </Page>
  );
}
