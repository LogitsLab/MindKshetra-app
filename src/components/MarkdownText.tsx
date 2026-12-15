import React from "react";
import { View, type StyleProp, type TextStyle } from "react-native";
import { Text } from "@/components/Text";
import { spacing } from "@/theme/tokens";
import { inlineSegments } from "@/components/markdownInline";

/**
 * Minimal Markdown renderer for LLM replies (Madhav + chart readings).
 * The model emits `**bold**`, `*`/`-` bullets, `#` headings and blank-line
 * paragraphs; rendered as plain <Text> these leaked literal asterisks/hashes to
 * the user. This handles exactly that subset — no tables, links or code blocks,
 * which the replies never use.
 */

type Variant = "body" | "soft" | "muted";

const BOLD_FONT = "Sora_600SemiBold";

const ITALIC_FONT_STYLE = "italic" as const;

/** A line as Text-safe children. */
function inline(text: string): React.ReactNode[] {
  return inlineSegments(text).map((seg, i) => {
    if (seg.kind === "bold") {
      return (
        <Text key={`b${i}`} style={{ fontFamily: BOLD_FONT }}>
          {seg.text}
        </Text>
      );
    }
    if (seg.kind === "italic") {
      return (
        <Text key={`i${i}`} style={{ fontStyle: ITALIC_FONT_STYLE }}>
          {seg.text}
        </Text>
      );
    }
    return seg.text;
  });
}

export function MarkdownText({
  text,
  variant = "body",
  color,
  style,
}: {
  text: string;
  variant?: Variant;
  color?: string;
  style?: StyleProp<TextStyle>;
}) {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: React.ReactNode[] = [];
  let prevBlank = false;
  let key = 0;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      prevBlank = true;
      continue;
    }
    const marginTop =
      blocks.length === 0 ? 0 : prevBlank ? spacing.sm : 4;
    prevBlank = false;

    const heading = line.match(/^#{1,6}\s+(.*)$/);
    if (heading) {
      blocks.push(
        <Text
          key={key++}
          variant={variant}
          color={color}
          style={[style, { marginTop, fontFamily: BOLD_FONT }]}
        >
          {inline(heading[1])}
        </Text>
      );
      continue;
    }

    const bullet = line.match(/^[-*•]\s+(.*)$/);
    if (bullet) {
      blocks.push(
        <View key={key++} style={{ flexDirection: "row", marginTop }}>
          <Text variant={variant} color={color} style={[style, { marginRight: 6 }]}>
            {"•"}
          </Text>
          <Text variant={variant} color={color} style={[style, { flex: 1 }]}>
            {inline(bullet[1])}
          </Text>
        </View>
      );
      continue;
    }

    blocks.push(
      <Text key={key++} variant={variant} color={color} style={[style, { marginTop }]}>
        {inline(line)}
      </Text>
    );
  }

  return <View>{blocks}</View>;
}
