import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// Ikon layar beranda iOS dari app/icon.svg, agar keduanya selalu sama.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default async function AppleIcon() {
  const svg = await readFile(join(process.cwd(), "app/icon.svg"), "utf8");
  // iOS membulatkan sudut sendiri: latar penuh, tanpa rx.
  const src = `data:image/svg+xml;base64,${Buffer.from(svg.replace(` rx="7"`, "")).toString("base64")}`;
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#0b0f14" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} width={180} height={180} alt="" />
    </div>,
    size,
  );
}
