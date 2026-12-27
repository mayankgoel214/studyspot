import { redirect } from "next/navigation";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { ensureProfile } from "@/lib/queries";
import { OnboardingForm } from "./form";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const profile = await ensureProfile(user);
  // If already complete, no need to be here
  if (profile.year && profile.major) redirect(safeNext(sp.next));

  return (
    <div className="stage">
      <div className="phone">
        <div className="phone__notch" />
        <div className="phone__screen overflow-y-auto no-scrollbar">
          <OnboardingForm initialName={profile.display_name} next={sp.next} email={user.email} />
        </div>
      </div>
    </div>
  );
}
