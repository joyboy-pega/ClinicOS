import { redirect } from "next/navigation";
import { BranchSwitcher } from "@/components/branch-switcher";
import { ClinicWorkspace } from "@/components/clinic-workspace";
import { OnboardingForm } from "@/components/onboarding-form";
import { SignOutButton } from "@/components/sign-out-button";
import { canAccessBranch } from "@/lib/rbac";
import { getCurrentUser, getOrganizationMemberships } from "@/lib/tenant";

const navigation = [
  ["⌂", "Overview", "overview"],
  ["♧", "Patients", "patients"],
  ["◷", "Appointments", "appointments"],
  ["✚", "Consultations", "consultations"],
  ["▤", "Billing", "billing"],
  ["◫", "Documents", "documents"],
  ["◷", "Attendance & leave", "attendance"],
  ["⚙", "Subscription", "subscription"],
  ["◫", "Team", "team"],
];
const sectionRoles: Record<string, string[]> = {
  overview: ["OWNER", "ORG_ADMIN", "BRANCH_MANAGER", "DOCTOR", "RECEPTIONIST", "ACCOUNTANT"],
  patients: ["OWNER", "ORG_ADMIN", "BRANCH_MANAGER", "DOCTOR", "RECEPTIONIST"],
  appointments: ["OWNER", "ORG_ADMIN", "BRANCH_MANAGER", "DOCTOR", "RECEPTIONIST"],
  consultations: ["OWNER", "ORG_ADMIN", "DOCTOR"],
  billing: ["OWNER", "ORG_ADMIN", "BRANCH_MANAGER", "RECEPTIONIST", "ACCOUNTANT"],
  documents: ["OWNER", "ORG_ADMIN", "BRANCH_MANAGER", "DOCTOR"],
  attendance: ["OWNER", "ORG_ADMIN", "BRANCH_MANAGER", "DOCTOR", "RECEPTIONIST"],
  subscription: ["OWNER", "ORG_ADMIN"],
  team: ["OWNER", "ORG_ADMIN", "BRANCH_MANAGER"],
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string; branchId?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const params = await searchParams;
  const memberships = await getOrganizationMemberships(user.id);
  const membership = memberships[0];

  if (!membership) {
    return (
      <main className="dashboard">
        <div className="onboarding-wrap">
          <p className="eyebrow">ClinicOS setup</p>
          <h1>Set up your clinic</h1>
          <p>
            Create your organization and first branch. Your account will be assigned
            the organization owner role.
          </p>
          <OnboardingForm />
        </div>
      </main>
    );
  }

  const visibleNavigation = navigation.filter(([, , key]) => sectionRoles[key]?.includes(membership.role));
  const section = visibleNavigation.find(([, , key]) => key === params.section)?.[2] ?? "overview";
  const assignedBranchIds = membership.branchAccess.map((entry) => entry.branchId);
  const accessibleBranches = membership.organization.branches.filter((candidate) =>
    canAccessBranch(membership.role, candidate.id, assignedBranchIds),
  );
  const branch =
    accessibleBranches.find((candidate) => candidate.id === params.branchId) ??
    accessibleBranches[0];
  const branchQuery = branch ? `&branchId=${encodeURIComponent(branch.id)}` : "";
  const initial = user.name.trim().charAt(0).toUpperCase() || "C";

  return (
    <main className="dashboard">
      <aside className="sidebar">
        <a href={branch ? `/dashboard?branchId=${encodeURIComponent(branch.id)}` : "/dashboard"} className="brand">
          <span className="brand-mark">+</span>
          <span>ClinicOS</span>
        </a>
        <p className="nav-label">Workspace</p>
        <nav className="nav-list" aria-label="Main navigation">
          {visibleNavigation.map(([icon, label, key]) => (
            <a
              className={`nav-item${key === section ? " active" : ""}`}
              href={`/dashboard?section=${key}${branchQuery}`}
              key={label}
            >
              <span className="nav-icon" aria-hidden="true">{icon}</span>
              {label}
            </a>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <strong>{membership.organization.name}</strong>
          <br />
          <small>{membership.role.replace("_", " ").toLowerCase()}</small>
        </div>
      </aside>
      <section className="workspace">
        <header className="topbar">
          <BranchSwitcher
            branches={accessibleBranches.map((candidate) => ({
              id: candidate.id,
              name: candidate.name,
            }))}
            selectedBranchId={branch?.id ?? ""}
            section={section}
          />
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ color: "var(--muted)", fontSize: 12 }}>{user.name}</span>
            <span className="avatar" aria-label={user.name}>{initial}</span>
            <SignOutButton />
          </div>
        </header>
        <ClinicWorkspace
          organizationId={membership.organizationId}
          branchId={branch?.id ?? ""}
          branchName={branch?.name ?? "No branch"}
          timezone={branch?.timezone ?? "Asia/Kolkata"}
          userName={user.name}
          role={membership.role}
          section={section}
        />
      </section>
    </main>
  );
}
