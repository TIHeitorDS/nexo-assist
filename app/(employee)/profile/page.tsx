import EmployeeTopBar from "@/ui/employee-top-bar";
import ProfileAccountCard from "@/ui/profile-account-card";
import ProfilePasswordCard from "@/ui/profile-password-card";

export default function EmployeeProfilePage() {
  return (
    <>
      <EmployeeTopBar currentLabel="Meu perfil" />

      <main className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-10 py-12">
        <div className="flex w-full max-w-150 flex-col gap-8">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-[24px] leading-tight font-bold tracking-[-0.4px] text-ink">
              Meu perfil
            </h1>
            <p className="text-[14.5px] text-ink-3">
              Seus dados de acesso ao service desk de TI.
            </p>
          </div>

          <ProfileAccountCard />
          <ProfilePasswordCard />
        </div>
      </main>
    </>
  );
}
