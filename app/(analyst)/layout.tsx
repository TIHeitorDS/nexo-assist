import AnalystRail from "@/src/ui/analyst-rail";

export default function AnalystLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex h-dvh overflow-hidden bg-paper text-ink">
      <AnalystRail />
      <div className="flex h-full min-w-0 flex-1">{children}</div>
    </div>
  );
}
