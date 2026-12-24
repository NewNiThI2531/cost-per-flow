import { ImageResponse } from "next/og";

/**
 * Generates a full-bleed square PNG icon for Apple Touch Icon and PWA manifests.
 * Intentionally avoids rounded corners so iOS/Android apply native masking cleanly.
 */
export function renderBrandIcon(dimension: number): ImageResponse {
  const padX = Math.round(dimension * 0.2);
  const barHeight = Math.max(4, Math.round(dimension * 0.11));
  const barRadius = Math.round(barHeight / 2);
  const rowGap = Math.max(4, Math.round(dimension * 0.085));
  const colGap = Math.max(3, Math.round(dimension * 0.048));
  const innerWidth = dimension - padX * 2;

  const midLeftWidth = Math.round((innerWidth - colGap) * 0.65);
  const midRightWidth = innerWidth - colGap - midLeftWidth;

  const botLeftWidth = Math.round((innerWidth - colGap) * 0.48);
  const botRightWidth = innerWidth - colGap - botLeftWidth;

  return new ImageResponse(
    (
      <div
        style={{
          width: dimension,
          height: dimension,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundImage:
            "linear-gradient(135deg, #0c1d2c 0%, #133e63 36%, #1c72a3 70%, #583c59 100%)",
          paddingLeft: padX,
          paddingRight: padX,
          gap: rowGap,
        }}
      >
        {/* Tier 1: Gross Income (full-width white bar) */}
        <div
          style={{
            width: innerWidth,
            height: barHeight,
            borderRadius: barRadius,
            backgroundColor: "#ffffff",
            display: "flex",
          }}
        />

        {/* Tier 2: Transfers (#63ccf5) + Deductions (#e58ca8) */}
        <div
          style={{
            width: innerWidth,
            display: "flex",
            flexDirection: "row",
            gap: colGap,
          }}
        >
          <div
            style={{
              width: midLeftWidth,
              height: barHeight,
              borderRadius: barRadius,
              backgroundColor: "#63ccf5",
              display: "flex",
            }}
          />
          <div
            style={{
              width: midRightWidth,
              height: barHeight,
              borderRadius: barRadius,
              backgroundColor: "#e58ca8",
              display: "flex",
            }}
          />
        </div>

        {/* Tier 3: Net Remaining (#7de0be) + translucent white 22% */}
        <div
          style={{
            width: innerWidth,
            display: "flex",
            flexDirection: "row",
            gap: colGap,
          }}
        >
          <div
            style={{
              width: botLeftWidth,
              height: barHeight,
              borderRadius: barRadius,
              backgroundColor: "#7de0be",
              display: "flex",
            }}
          />
          <div
            style={{
              width: botRightWidth,
              height: barHeight,
              borderRadius: barRadius,
              backgroundColor: "rgba(255, 255, 255, 0.22)",
              display: "flex",
            }}
          />
        </div>
      </div>
    ),
    {
      width: dimension,
      height: dimension,
    }
  );
}
