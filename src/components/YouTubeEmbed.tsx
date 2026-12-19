import React, { useCallback } from "react";
import { StyleSheet, View } from "react-native";
import * as Linking from "expo-linking";
import { WebView, type WebViewNavigation } from "react-native-webview";

type Props = {
  /** A youtube-nocookie embed URL from a data module, never a raw watch URL. */
  url: string;
  /** Spoken by a screen reader in place of the frame's contents. */
  title: string;
};

/**
 * YouTube's player, inline in the app.
 *
 * The frame stays visible and un-obscured: YouTube's Required Minimum
 * Functionality sets a 200x200 floor, and `minHeight` holds it on a narrow
 * phone where 16:9 alone would collapse to ~180px tall.
 *
 * PLAYBACK IS FOREGROUND ONLY, and that is not a bug to fix later. A WebView
 * player stops when the screen locks or the app is backgrounded, and
 * configuring around that would make this a background player, which the
 * Developer Policies (III.I) forbid. Callers therefore keep an
 * "open on YouTube" action beside this for anyone settling in for a long
 * listen, where the real app gives background audio and lock-screen controls.
 */
export function YouTubeEmbed({ url, title }: Props) {
  /**
   * Keep the WebView a player, not a browser. A tap on the YouTube logo or a
   * suggested video would otherwise navigate inside the frame and strand the
   * reader in a half-chrome YouTube with no way back. Anything the player
   * itself loads (media, consent, image hosts) passes through untouched —
   * filtering those would break playback.
   */
  const onShouldStart = useCallback((req: WebViewNavigation) => {
    if (req.navigationType !== "click") return true;
    let host = "";
    try {
      host = new URL(req.url).hostname;
    } catch {
      return false;
    }
    const allowed = [
      "youtube.com",
      "youtube-nocookie.com",
      "google.com",
      "googlevideo.com",
      "ytimg.com",
      "gstatic.com",
      "ggpht.com",
    ];
    if (allowed.some((d) => host === d || host.endsWith(`.${d}`))) return true;
    void Linking.openURL(req.url).catch(() => undefined);
    return false;
  }, []);

  return (
    <View style={styles.frame}>
      <WebView
        source={{ uri: url }}
        style={styles.web}
        // Without this iOS ignores the layout and plays fullscreen.
        allowsInlineMediaPlayback
        // The reader already tapped; this lets the embed's autoplay=1 run.
        mediaPlaybackRequiresUserAction={false}
        allowsFullscreenVideo
        javaScriptEnabled
        domStorageEnabled
        // Android: stop target=_blank links opening an empty window.
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={onShouldStart}
        accessibilityLabel={title}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: "100%",
    aspectRatio: 16 / 9,
    minHeight: 200,
    backgroundColor: "#000000",
    overflow: "hidden",
  },
  web: { flex: 1, backgroundColor: "#000000" },
});
