import { redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/tenant";

export default async function PlatformAdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const account = await prisma.user.findUnique({
    where: { id: user.id },
    select: { platformRole: true, name: true },
  });
  if (account?.platformRole !== "SUPER_ADMIN") {
    return (
      <main style={{ maxWidth: 640, margin: "64px auto", padding: "0 20px" }}>
        <h1>Access denied</h1>
        <p className="muted-copy">Platform administrator privileges are required to view this page.</p>
        <Link href="/dashboard" style={{ color: "var(--teal)", fontWeight: 600 }}>
          ← Return to clinic dashboard
        </Link>
      </main>
    );
  }

  const [plans, organizations] = await Promise.all([
    prisma.subscriptionPlan.findMany({ orderBy: { monthlyPrice: "asc" } }),
    prisma.organization.findMany({
      include: {
        subscription: { include: { plan: true } },
        _count: { select: { branches: true, doctors: true, staff: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  return (
    <main style={{ maxWidth: 1080, margin: "40px auto", padding: "0 24px" }}>
      <div className="page-heading">
        <div>
          <p className="eyebrow">ClinicOS SaaS Admin</p>
          <h1>Platform console</h1>
          <p>Manage subscription plans and monitor tenant organizations.</p>
        </div>
        <Link href="/dashboard" className="small-button secondary-button">
          Dashboard
        </Link>
      </div>
      <section className="stat-grid">
        <article className="stat-card"><span>Organizations</span><strong>{organizations.length}</strong></article>
        <article className="stat-card"><span>Plans</span><strong>{plans.length}</strong></article>
        <article className="stat-card">
          <span>Active subscriptions</span>
          <strong>
            {organizations.filter((org) => org.subscription?.status === "ACTIVE").length}
          </strong>
        </article>
        <article className="stat-card">
          <span>Trialing</span>
          <strong>
            {organizations.filter((org) => org.subscription?.status === "TRIAL").length}
          </strong>
        </article>
      </section>
      <section className="panel" style={{ marginTop: 24 }}>
        <h2 className="section-title">Subscription plans</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Plan</th><th>Monthly</th><th>Annual</th><th>Limits (B / D / S)</th><th>Status</th></tr>
            </thead>
            <tbody>
              {plans.map((plan) => (
                <tr key={plan.id}>
                  <td><strong>{plan.name}</strong></td>
                  <td>₹{plan.monthlyPrice.toFixed(2)}</td>
                  <td>₹{plan.annualPrice.toFixed(2)}</td>
                  <td>{plan.maxBranches} / {plan.maxDoctors} / {plan.maxStaff}</td>
                  <td><span className="status-pill">{plan.active ? "ACTIVE" : "INACTIVE"}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="panel" style={{ marginTop: 24 }}>
        <h2 className="section-title">Tenant organizations</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Organization</th><th>Plan</th><th>Status</th><th>Usage (B / D / S)</th></tr>
            </thead>
            <tbody>
              {organizations.map((org) => (
                <tr key={org.id}>
                  <td><strong>{org.name}</strong><small>{org.slug}</small></td>
                  <td>{org.subscription?.plan.name ?? "None"}</td>
                  <td><span className="status-pill">{org.subscription?.status ?? "NONE"}</span></td>
                  <td>{org._count.branches} / {org._count.doctors} / {org._count.staff}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
