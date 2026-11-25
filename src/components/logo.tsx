"use client";

import React, { useState } from "react";
import { cn } from "@/lib/utils";

// Exact vector path data extracted from the company brand identity artwork
const PATHS = {
  w: "M 61.5 143.0 L 63.0 142.5 L 74.0 153.5 L 77.0 148.5 L 78.5 150.0 L 78.5 160.0 L 83.0 164.5 L 88.5 156.0 L 94.0 151.5 L 105.0 149.5 L 119.0 151.5 L 145.0 149.5 L 153.0 151.5 L 160.5 162.0 L 206.5 268.0 L 210.5 273.0 L 213.5 283.0 L 218.0 286.5 L 222.5 282.0 L 248.0 226.5 L 272.5 269.0 L 284.5 286.0 L 290.5 297.0 L 290.0 300.5 L 253.5 374.0 L 248.0 381.5 L 245.0 383.5 L 182.0 383.5 L 176.0 380.5 L 86.5 183.0 Z M 490.5 151.0 L 500.5 152.0 L 500.5 297.0 L 464.5 378.0 L 457.0 383.5 L 392.0 382.5 L 387.5 378.0 L 381.5 367.0 L 360.5 324.0 L 348.5 298.0 L 387.5 231.0 L 391.5 229.0 L 393.5 236.0 L 406.5 259.0 L 415.5 282.0 L 420.0 286.5 L 423.0 284.5 L 429.5 273.0 L 429.5 270.0 L 479.5 159.0 L 486.0 151.5 Z",
  sprout: "M 19.5 92.0 L 25.0 91.5 L 39.0 97.5 L 53.5 110.0 L 60.5 122.0 L 62.5 129.0 L 62.5 140.0 L 74.0 152.5 L 75.5 149.0 L 75.5 133.0 L 80.5 121.0 L 85.0 115.5 L 92.0 110.5 L 99.5 110.0 L 100.5 119.0 L 98.5 123.0 L 98.5 129.0 L 92.5 139.0 L 80.5 147.0 L 79.5 159.0 L 83.0 162.5 L 86.5 156.0 L 96.0 149.5 L 115.0 148.5 L 119.5 150.0 L 104.0 149.5 L 94.0 151.5 L 88.5 155.0 L 87.5 159.0 L 83.0 163.5 L 78.5 159.0 L 78.5 149.0 L 77.0 147.5 L 74.0 153.5 L 62.0 142.5 L 61.5 145.0 L 65.5 150.0 L 70.5 156.0 L 86.5 184.0 L 94.5 201.0 L 96.5 209.0 L 106.5 228.0 L 107.5 233.0 L 111.5 238.0 L 113.5 246.0 L 119.5 257.0 L 118.5 260.0 L 84.5 183.0 L 71.5 160.0 L 58.0 142.5 L 46.0 140.5 L 40.0 137.5 L 29.5 128.0 L 20.5 110.0 L 20.5 100.0 L 18.5 97.0 Z",
  bin: "M 288.5 21.0 L 349.0 20.5 L 353.0 22.5 L 358.5 30.0 L 359.5 45.0 L 361.0 46.5 L 390.0 46.5 L 395.0 48.5 L 398.5 52.0 L 400.5 57.0 L 400.0 74.5 L 389.0 67.5 L 352.0 67.5 L 249.0 67.5 L 243.0 69.5 L 238.0 73.5 L 237.5 57.0 L 240.5 51.0 L 248.0 46.5 L 277.0 46.5 L 278.5 44.0 L 278.5 32.0 L 281.5 26.0 Z M 298.5 34.0 L 338.0 33.5 L 343.5 39.0 L 343.5 45.0 L 339.0 45.5 L 296.0 46.5 L 294.5 45.0 L 294.5 38.0 Z M 255.5 79.0 L 382.0 78.5 L 387.5 82.0 L 389.5 86.0 L 388.5 178.0 L 381.5 204.0 L 373.5 220.0 L 364.5 233.0 L 336.5 267.0 L 320.5 293.0 L 318.0 294.5 L 309.5 280.0 L 301.5 260.0 L 298.5 240.0 L 299.5 222.0 L 305.0 213.5 L 326.0 205.5 L 342.0 193.5 L 353.5 180.0 L 360.5 166.0 L 362.5 156.0 L 364.5 153.0 L 365.5 142.0 L 367.5 139.0 L 367.5 114.0 L 365.5 110.0 L 365.5 103.0 L 363.5 98.0 L 361.0 96.5 L 341.0 110.5 L 320.0 120.5 L 306.0 130.5 L 296.5 140.0 L 290.5 148.0 L 284.5 160.0 L 281.5 169.0 L 281.5 192.0 L 284.5 201.0 L 290.5 211.0 L 287.5 225.0 L 287.5 248.0 L 286.0 248.5 L 276.5 237.0 L 264.5 219.0 L 257.5 204.0 L 253.5 194.0 L 253.5 188.0 L 251.5 185.0 L 251.5 176.0 L 249.5 174.0 L 249.5 95.0 L 247.5 89.0 L 251.5 81.0 Z M 246.5 225.0 L 249.0 224.5 L 250.5 226.0 L 254.5 236.0 L 279.5 276.0 L 274.5 271.0 L 264.5 253.0 L 259.5 247.0 L 249.5 227.0 L 247.0 227.5 L 232.5 258.0 L 231.5 263.0 L 222.5 281.0 L 219.5 283.0 L 242.5 236.0 Z M 388.5 227.0 L 391.0 226.5 L 392.5 228.0 L 405.5 256.0 L 401.5 251.0 L 391.5 229.0 L 389.0 228.5 L 358.0 279.5 L 348.5 296.0 L 348.5 301.0 L 352.5 309.0 L 349.5 307.0 L 346.5 297.0 Z M 405.5 258.0 L 407.5 259.0 L 410.5 268.0 Z M 279.5 278.0 L 281.5 279.0 L 292.5 299.0 L 287.5 309.0 L 285.5 309.0 L 290.5 301.0 L 290.5 297.0 Z",
  cutout: "M 359.5 101.0 L 362.5 101.0 L 362.5 109.0 L 364.5 113.0 L 364.5 140.0 L 362.5 143.0 L 362.5 152.0 L 356.5 169.0 L 349.5 182.0 L 338.0 194.5 L 324.0 204.5 L 307.0 210.5 L 300.5 215.0 L 297.5 221.0 L 297.5 233.0 L 295.5 236.0 L 297.5 242.0 L 295.5 249.0 L 297.5 252.0 L 297.5 257.0 L 299.5 259.0 L 301.5 268.0 L 314.5 294.0 L 317.0 296.5 L 321.0 296.5 L 335.5 272.0 L 370.5 229.0 L 370.5 254.0 L 348.5 290.0 L 344.0 300.5 L 295.0 300.5 L 283.5 277.0 L 275.5 267.0 L 274.5 263.0 L 259.5 240.0 L 259.5 215.0 L 261.5 216.0 L 267.5 228.0 L 282.5 248.0 L 287.0 251.5 L 291.5 249.0 L 292.5 247.0 L 290.5 244.0 L 289.5 226.0 L 292.5 220.0 L 293.5 211.0 L 290.5 208.0 L 286.5 200.0 L 285.5 193.0 L 283.5 191.0 L 283.5 170.0 L 285.5 164.0 L 292.5 149.0 L 309.0 131.5 L 325.0 120.5 L 346.0 110.5 Z",
  aste: "M 615.5 182.0 L 629.0 181.5 L 638.0 183.5 L 641.5 186.0 L 641.5 192.0 L 637.0 202.5 L 627.0 199.5 L 622.0 199.5 L 619.5 201.0 L 618.5 205.0 L 622.0 208.5 L 626.0 209.5 L 636.0 215.5 L 640.5 220.0 L 643.5 226.0 L 643.5 239.0 L 638.5 250.0 L 629.0 256.5 L 618.0 257.5 L 611.0 257.5 L 602.0 255.5 L 594.5 248.0 L 595.5 237.0 L 599.0 231.5 L 612.0 238.5 L 618.0 238.5 L 620.5 236.0 L 620.5 233.0 L 618.0 230.5 L 606.0 224.5 L 599.5 218.0 L 596.5 210.0 L 596.5 198.0 L 598.5 193.0 L 607.0 184.5 Z M 543.5 183.0 L 568.0 182.5 L 571.5 186.0 L 571.5 190.0 L 573.5 194.0 L 574.5 202.0 L 580.5 221.0 L 580.5 225.0 L 583.5 233.0 L 588.5 255.0 L 587.0 256.5 L 570.0 256.5 L 566.5 254.0 L 564.0 244.5 L 563.0 240.5 L 546.0 240.5 L 544.5 243.0 L 542.5 254.0 L 541.0 255.5 L 539.0 256.5 L 525.0 256.5 L 522.5 255.0 L 527.5 239.0 L 527.5 235.0 L 529.5 231.0 L 531.5 220.0 L 533.5 216.0 L 534.5 208.0 L 537.5 201.0 L 540.5 185.0 Z M 650.5 183.0 L 698.0 182.5 L 699.5 184.0 L 700.5 187.0 L 699.5 200.0 L 698.0 201.5 L 684.5 202.0 L 684.5 242.0 L 684.0 256.5 L 666.0 256.5 L 664.5 255.0 L 664.5 202.0 L 650.5 201.0 L 648.5 194.0 L 649.5 184.0 Z M 707.5 183.0 L 748.5 183.0 L 749.5 196.0 L 748.0 200.5 L 727.5 201.0 L 727.5 212.0 L 742.0 212.5 L 743.5 218.0 L 742.5 226.0 L 741.0 227.5 L 727.5 228.0 L 727.5 238.0 L 729.0 238.5 L 748.0 238.5 L 749.5 242.0 L 749.5 253.0 L 748.0 256.5 L 709.0 256.5 L 707.5 255.0 Z M 553.5 205.0 L 555.5 205.0 L 556.5 213.0 L 559.5 222.0 L 559.5 227.0 L 555.0 227.5 L 548.5 227.0 L 548.5 223.0 L 550.5 219.0 Z",
  ise: "M 591.5 297.0 L 604.0 296.5 L 613.0 298.5 L 617.5 302.0 L 616.5 310.0 L 612.0 318.5 L 606.0 315.5 L 599.0 314.5 L 594.5 317.0 L 594.5 321.0 L 607.0 328.5 L 609.0 328.5 L 617.5 337.0 L 619.5 342.0 L 619.5 354.0 L 616.5 362.0 L 609.0 369.5 L 605.0 371.5 L 595.0 372.5 L 580.0 371.5 L 576.0 369.5 L 570.5 364.0 L 570.5 355.0 L 572.5 349.0 L 575.0 346.5 L 587.0 353.5 L 594.0 353.5 L 596.5 350.0 L 595.0 346.5 L 579.0 337.5 L 576.5 335.0 L 572.5 327.0 L 572.5 313.0 L 574.5 308.0 L 583.0 299.5 Z M 524.5 298.0 L 562.5 298.0 L 564.5 305.0 L 563.5 313.0 L 561.0 315.5 L 554.5 316.0 L 554.5 354.0 L 562.0 354.5 L 563.5 356.0 L 564.5 358.0 L 564.5 368.0 L 563.0 370.5 L 562.0 371.5 L 524.5 371.0 L 523.5 368.0 L 524.5 355.0 L 533.5 354.0 L 533.5 316.0 L 526.0 315.5 L 523.5 313.0 L 523.5 300.0 Z M 630.5 298.0 L 670.0 297.5 L 671.5 300.0 L 671.5 313.0 L 670.0 315.5 L 649.5 316.0 L 650.0 327.5 L 664.0 327.5 L 665.5 331.0 L 664.0 342.5 L 649.5 343.0 L 649.5 353.0 L 651.0 354.5 L 670.0 354.5 L 671.5 356.0 L 671.5 370.0 L 670.0 371.5 L 631.0 371.5 L 629.5 370.0 L 629.5 299.0 Z",
};

export type LogoProps = {
  className?: string;
  markClassName?: string;
  wordClassName?: string;
  variant?: "adaptive" | "dark" | "light" | "color";
  animated?: boolean;
  onClick?: () => void;
};

/**
 * WasteWise brand icon mark:
 * - Geometric "W" monogram
 * - Two-leaf sprout growing organically out of the top-left outer wing
 * - Organic waste collection bin resting inside the central V
 * - Stylized dark leaf silhouette cutout inside the bin
 */
export function LogoMark({
  className,
  variant = "adaptive",
  animated = true,
}: {
  className?: string;
  variant?: "adaptive" | "dark" | "light" | "color";
  animated?: boolean;
}) {
  const isDark = variant === "dark";
  const isLight = variant === "light";

  // Palette tuning:
  // On dark: soft sage white for W, rich leaf green for bin/sprout, dark forest for leaf cutout
  // On light: ink green/dark slate for W, rich leaf green for bin/sprout, background tone for cutout
  const wColor = isDark ? "#e0efe3" : isLight ? "#112218" : "currentColor";
  const greenColor = isDark ? "#7ea87c" : "#60935d";
  const cutoutColor = isDark ? "#101c17" : isLight ? "#ffffff" : "var(--background, #edf1ef)";

  return (
    <svg
      viewBox="15 15 490 375"
      role="img"
      aria-label="WasteWise brand emblem"
      className={cn("h-8 w-auto inline-block select-none overflow-visible group", className)}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g className="transition-transform duration-300 group-hover:scale-[1.02]">
        {/* The "W" letterform */}
        <path d={PATHS.w} fill={wColor} />

        {/* Sprout with 2 leaves growing from top-left */}
        <g className={cn(animated && "animate-sprout-sway transition-transform")}>
          <path d={PATHS.sprout} fill={greenColor} />
        </g>

        {/* Bin in the center V */}
        <g className="group-hover:-translate-y-1 transition-transform duration-300 ease-out">
          {/* Bin container body, handle, lid */}
          <path d={PATHS.bin} fill={greenColor} />
          {/* Central leaf cutout */}
          <path
            d={PATHS.cutout}
            fill={cutoutColor}
            className={cn(animated && "animate-leaf-breathe")}
          />
        </g>
      </g>
    </svg>
  );
}

/**
 * WasteWise Full Lockup Logo:
 * Matches the official company visual identity:
 * - Stylized "W" emblem on the left
 * - Stacked "ASTE" and "ISE" on the right
 * - Together forming "WASTE" (top line) and "WISE" (bottom line)
 */
export function LogoLockup({
  className,
  variant = "adaptive",
  animated = true,
  onClick,
}: LogoProps) {
  const [rippling, setRippling] = useState(false);

  const isDark = variant === "dark";
  const isLight = variant === "light";

  const wColor = isDark ? "#e0efe3" : isLight ? "#112218" : "currentColor";
  const greenColor = isDark ? "#7ea87c" : "#60935d";
  const textColor = isDark ? "#ffffff" : isLight ? "#112218" : "currentColor";
  const cutoutColor = isDark ? "#101c17" : isLight ? "#ffffff" : "var(--background, #edf1ef)";

  const handleClick = () => {
    setRippling(true);
    setTimeout(() => setRippling(false), 600);
    if (onClick) onClick();
  };

  return (
    <span
      onClick={handleClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      className={cn(
        "inline-flex items-center cursor-pointer select-none group relative transition-transform duration-200 active:scale-95",
        className
      )}
      title="WasteWise"
    >
      <svg
        viewBox="15 15 745 375"
        role="img"
        aria-label="WasteWise"
        className="h-full w-auto max-h-full overflow-visible"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <g className={cn("transition-all duration-300", rippling && "scale-105")}>
          {/* 1. Monogram W */}
          <path
            d={PATHS.w}
            fill={wColor}
            className="transition-colors duration-200 group-hover:brightness-110"
          />

          {/* 2. Sprout (Organic Leaves) */}
          <g className={cn(animated && "animate-sprout-sway origin-[75px_160px]")}>
            <path
              d={PATHS.sprout}
              fill={greenColor}
              className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.1)] transition-colors"
            />
          </g>

          {/* 3. Waste Bin with Leaf Cutout */}
          <g className="transition-transform duration-300 ease-out group-hover:-translate-y-1">
            <path d={PATHS.bin} fill={greenColor} />
            <path
              d={PATHS.cutout}
              fill={cutoutColor}
              className={cn(animated && "animate-leaf-breathe origin-[318px_200px]")}
            />
          </g>

          {/* 4. Wordmark: ASTE (top) & ISE (bottom) */}
          <g fill={textColor} className="transition-colors duration-200">
            {/* ASTE */}
            <path d={PATHS.aste} />
            {/* ISE */}
            <path d={PATHS.ise} />
          </g>
        </g>
      </svg>
    </span>
  );
}

/**
 * WasteWise Hero Presentation Showcase:
 * Full banner presenting the company logo in its native dark-mode aesthetic
 * with ambient eco-glow, leaf breeze animations, and interactive live indicator.
 */
export function LogoHero({
  className,
  tagline = "Predict · Prevent · Process · Reuse",
}: {
  className?: string;
  tagline?: string;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl bg-[#101c17] p-8 text-white shadow-2xl border border-white/10 group",
        className
      )}
    >
      {/* Background ambient lighting */}
      <div className="pointer-events-none absolute -inset-px opacity-75 bg-[radial-gradient(ellipse_at_30%_50%,rgba(126,168,124,0.18),transparent_65%)]" />
      <div className="pointer-events-none absolute -right-20 -bottom-20 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl animate-glow-pulse" />

      {/* Main Logo Container */}
      <div className="relative z-10 flex flex-col items-start gap-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-950/60 px-3 py-1 text-[11px] font-semibold text-emerald-300 backdrop-blur-md">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
          </span>
          Official Company Identity
        </div>

        {/* High-res Animated Logo Lockup */}
        <LogoLockup variant="dark" animated={true} className="h-20 sm:h-24 w-auto" />

        {/* Brand Tagline */}
        <p className="text-xs sm:text-sm font-medium tracking-wide text-emerald-200/80">
          {tagline}
        </p>
      </div>
    </div>
  );
}

/**
 * Compact square tile form of the mark — for favicons, headers and mobile menus.
 */
export function LogoTile({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#101c17] ring-1 ring-white/10 shadow-sm overflow-hidden p-1 group hover:ring-emerald-500/30 transition-all",
        className
      )}
      title="WasteWise"
    >
      <LogoMark variant="dark" animated={true} className="h-full w-auto" />
    </span>
  );
}
