import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { COMPANY } from "@/lib/constants";

export const alt = `${COMPANY.name} — Genuine industrial and IT hardware, quoted for tenders and projects across Pakistan`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const logo = await readFile(path.join(process.cwd(), "public/brand/nidus-logo.png"));
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "72px",
          background: "linear-gradient(135deg, #0c2348 0%, #16315f 55%, #0c2348 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            background: "#ffffff",
            borderRadius: 16,
            padding: "12px 18px",
            width: 340,
          }}
        >
          <img src={logoSrc} width={304} height={148} alt="" />
        </div>

        <div
          style={{
            display: "flex",
            marginTop: 36,
            fontSize: 58,
            fontWeight: 800,
            lineHeight: 1.12,
            letterSpacing: "-0.02em",
            maxWidth: 980,
          }}
        >
          Genuine industrial and IT hardware, quoted for your project
        </div>

        <div
          style={{
            display: "flex",
            marginTop: 24,
            fontSize: 28,
            color: "rgba(255,255,255,0.82)",
            lineHeight: 1.4,
          }}
        >
          Tenders, contractors, data centers, and factories across Pakistan
        </div>

        <div style={{ display: "flex", marginTop: 28, fontSize: 24, color: "#e4c98a" }}>
          {`Datasheets, HS codes and origin documents · ${COMPANY.addressShort}`}
        </div>
      </div>
    ),
    size
  );
}
