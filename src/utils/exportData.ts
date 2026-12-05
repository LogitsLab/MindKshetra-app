import { Platform, Share } from "react-native";
import * as Sharing from "expo-sharing";
import { File, Paths } from "expo-file-system";
import { userApi } from "@/api/endpoints";
import { dayStamp } from "@/utils/dates";

/**
 * Download my data: journal, saved verses, charts and practice, as one JSON
 * file the person keeps (a share sheet on phones, a download on the web).
 */
export async function exportMyData(): Promise<void> {
  const data = await userApi.exportData();
  const json = JSON.stringify(data, null, 2);
  const name = `mindkshetra-export-${dayStamp()}.json`;

  if (Platform.OS === "web") {
    const doc = (globalThis as { document?: any }).document;
    const URLApi = (globalThis as { URL?: any }).URL;
    const BlobCtor = (globalThis as { Blob?: any }).Blob;
    if (doc && URLApi && BlobCtor) {
      const url = URLApi.createObjectURL(new BlobCtor([json], { type: "application/json" }));
      const a = doc.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      URLApi.revokeObjectURL(url);
      return;
    }
  }

  try {
    const file = new File(Paths.cache, name);
    if (file.exists) file.delete();
    file.create();
    file.write(json);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(file.uri, {
        mimeType: "application/json",
        UTI: "public.json",
        dialogTitle: "MindKshetra",
      });
      return;
    }
  } catch {
    /* fall back to plain text below */
  }
  await Share.share({ title: "MindKshetra", message: json });
}
