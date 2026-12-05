import type { ImageSourcePropType } from "react-native";
import { images } from "@/theme/assets";

/** One painting per journey, so a journey reads the same on every screen. */
const ART: Record<string, ImageSourcePropType> = {
  "gita-21": images.pathExplore,
  "anxiety-7": images.pathMood,
  "grief-7": images.krishnaCharan,
  "purpose-7": images.pathPaths,
  "relationships-7": images.pathCommunity,
  "sleep-7": images.krishnaGlade,
  "student-7": images.pathMadhav,
  "sitting-course": images.pathMeditation,
  sadhana: images.pathSadhana,
};

export function journeyArt(id: string): ImageSourcePropType {
  return ART[id] ?? images.pathPaths;
}
