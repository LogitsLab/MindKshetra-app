import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { Sheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { IconButton, Skeleton } from "@/components/ui";
import { contentApi, userApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { localDigits } from "@/hooks/useYou";
import { cacheVerse, getCachedVerse } from "@/storage/local";
import type { Citation, Sloka } from "@/types";

/**
 * A verse Madhav named (design v3: MadhavCite): the verse itself, in a sheet
 * over the conversation, with ways to open, keep or hear it.
 */
export function CiteSheet({ cite, onClose }: { cite: Citation | null; onClose: () => void }) {
  const router = useRouter();
  const { lang } = useLanguage();
  const hi = lang === "hi";
  const { isSignedIn, isAnonymous } = useAuth();
  const [sloka, setSloka] = useState<Sloka | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!cite) return;
    let alive = true;
    setSloka(null);
    setSaved(false);
    void (async () => {
      const cached = await getCachedVerse<Sloka>(cite.id);
      if (cached && alive) setSloka(cached);
      if (!cached) {
        const fresh = await contentApi.sloka(cite.id).catch(() => null);
        if (fresh) {
          void cacheVerse(cite.id, fresh);
          if (alive) setSloka(fresh);
        }
      }
      if (isSignedIn && !isAnonymous) {
        const s = await userApi.favoriteStatus(cite.id).catch(() => null);
        if (alive && s) setSaved(Boolean(s.saved));
      }
    })();
    return () => {
      alive = false;
    };
  }, [cite, isSignedIn, isAnonymous]);

  const go = (path: string) => {
    onClose();
    router.push(path as never);
  };
  const save = () => {
    if (!cite) return;
    if (!isSignedIn || isAnonymous) return go("/sign-in");
    const next = !saved;
    setSaved(next);
    (next ? userApi.addFavorite(cite.id) : userApi.removeFavorite(cite.id)).catch(() => setSaved(!next));
  };

  const translation = sloka ? (hi ? sloka.hindi_translation : sloka.english_translation) : cite ? (hi && cite.hindi ? cite.hindi : cite.english) : "";
  return (
    <Sheet visible={cite != null} onClose={onClose} title={cite ? `${hi ? "गीता" : "Gita"} ${localDigits(cite.ref, lang)}` : undefined} testID="cite-sheet">
      {sloka ? (
        <Text variant="sanskrit" style={{ textAlign: "center" }}>
          {sloka.sanskrit_devanagari.replace(/\s*\|\s*/g, "।\n").trim()}
        </Text>
      ) : !translation ? (
        <Skeleton lines={3} />
      ) : null}
      {translation ? (
        <Text variant="soft" style={{ marginTop: 14, textAlign: "center" }}>
          {translation}
        </Text>
      ) : null}
      <View style={{ flexDirection: "row", gap: 10, marginTop: 20 }}>
        <View style={{ flex: 1 }}>
          <Button testID="cite-open" variant="secondary" label={hi ? "श्लोक खोलें" : "Open the verse"} onPress={() => cite && go(`/sloka/${cite.id}`)} />
        </View>
        <IconButton
          testID="cite-save"
          size={52}
          icon="bookmark"
          selected={saved}
          label={saved ? (hi ? "सहेजा गया" : "Saved") : hi ? "श्लोक सहेजें" : "Save verse"}
          onPress={save}
        />
        <IconButton testID="cite-listen" size={52} icon="play" label={hi ? "सुनें" : "Listen"} onPress={() => cite && go(`/sloka/${cite.id}?listen=1`)} />
      </View>
    </Sheet>
  );
}
