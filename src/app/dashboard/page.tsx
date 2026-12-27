import { redirect } from "next/navigation";
import { ClinicWorkspace } from "@/components/clinic-workspace";
import { OnboardingForm } from "@/components/onboarding-form";
import { SignOutButton } from "@/components/sign-out-button";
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
  searchParams: Promise<{ section?: string }>;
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
  const branch = membership.organization.branches[0];
  const initial = user.name.trim().charAt(0).toUpperCase() || "C";

  return (
    <main className="dashboard">
      <aside className="sidebar">
        <a href="/dashboard" className="brand">
          <span className="brand-mark">+</span>
          <span>ClinicOS</span>
        </a>
        <p className="nav-label">Workspace</p>
        <nav className="nav-list" aria-label="Main navigation">
          {visibleNavigation.map(([icon, label, key]) => (
            <a
              className={`nav-item${key === section ? " active" : ""}`}
              href={`/dashboard?section=${key}`}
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
          <span className="branch-picker">
            <span aria-hidden="true">⌖</span>
            {branch?.name ?? "Select a branch"}
          </span>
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
