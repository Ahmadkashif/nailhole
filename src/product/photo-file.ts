import sharp from "sharp";
import { product } from "@config";
import { Oops } from "../server/errors.ts";

const MOST = 50e6, isPng = (b: Uint8Array) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
/**
 * Turns a PNG into a JPEG of the size our own pages send. The PDF takes a JPEG as it is, but it has to unpack a PNG,
 * which would hold up everyone for up to seconds, each time a statement is made. Sharp does it once, beside the server's work.
 */
export async function asJpeg(file: File): Promise<File | { name: string; bytes: Uint8Array }> {
  if (file.size > product.uploads.maxMb * 1e6) return file; // Refused when it is saved.
  const given = new Uint8Array(await file.arrayBuffer());
  if (!isPng(given)) return file;
  try {
    const image = sharp(given, { limitInputPixels: false }), { width, height } = await image.metadata();
    if (width * height > MOST) throw new Oops(413, "That photo has over 50 million pixels. Make it smaller and try again.");
    const bytes = await image.autoOrient().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#fff" }).jpeg({ quality: 85 }).toBuffer();
    return { name: `${file.name.replace(/\.\w+$/, "") || "photo"}.jpg`, bytes: new Uint8Array(bytes) };
  } catch (e) {
    if (e instanceof Oops) throw e;
    throw new Oops(415, "We can't read that photo. Try another one.");
  }
}
