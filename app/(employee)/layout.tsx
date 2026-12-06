import EmployeeSidebar from "@/src/ui/employee-sidebar";

export default function EmployeeLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex h-dvh overflow-hidden bg-paper text-ink">
      <EmployeeSidebar />
      <div className="flex h-full min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
