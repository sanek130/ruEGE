import { GlassButton as Button, type GlassButtonProps } from "./liquid-glass/glass-button";
export { GlassTabs } from "./liquid-glass/glass-tabs";
export { GlassSearch } from "./liquid-glass/glass-search";
export * from "./liquid-glass/glass-dropdown-menu";

export function GlassButton({
  material = "neutral",
  className = "",
  ...props
}: Omit<GlassButtonProps, "material"> & { material?: "neutral" | "clear" | "tinted" }) {
  const tone =
    material === "clear"
      ? ""
      : material === "tinted"
        ? "bg-accent text-white primary"
        : "bg-control text-white";
  return (
    <Button
      {...props}
      material={material === "clear" ? "clear" : "tinted"}
      className={`control ${tone} ${className}`}
    />
  );
}
