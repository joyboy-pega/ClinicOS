"use client";

import { BuildingIcon, StethoscopeIcon, TeamIcon } from "./icons";
import { StatusPill } from "./status-pill";
import type { Subscription, SubscriptionUsage } from "./types";

export function SubscriptionPanel({
  subscription,
  usage,
}: {
  subscription: Subscription;
  usage: SubscriptionUsage;
}) {
  const meters = [
    { label: "Branches", used: usage.branches, limit: subscription.plan.maxBranches, icon: <BuildingIcon /> },
    { label: "Doctors", used: usage.doctors, limit: subscription.plan.maxDoctors, icon: <StethoscopeIcon /> },
    { label: "Staff", used: usage.staff, limit: subscription.plan.maxStaff, icon: <TeamIcon /> },
  ];

  return (
    <>
      <section className="welcome-card">
        <div>
          <p className="eyebrow">Current subscription</p>
          <h2>{subscription.plan.name}</h2>
          <p>
            Started {new Date(subscription.startsAt).toLocaleDateString()}
            {subscription.endsAt ? ` · Renewal/expiry ${new Date(subscription.endsAt).toLocaleDateString()}` : ""}
          </p>
          {subscription.graceEndsAt && (
            <p>Grace period ends {new Date(subscription.graceEndsAt).toLocaleDateString()}</p>
          )}
        </div>
        <div className="welcome-meta">
          <StatusPill status={subscription.status} />
        </div>
      </section>
      <h2 className="section-title">Plan usage</h2>
      <section className="stat-grid stat-grid-3">
        {meters.map(({ label, used, limit, icon }) => {
          const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
          return (
            <article className="stat-card" key={label}>
              <div className="stat-card-top">
                <span className="stat-card-label">{label}</span>
                <span className="stat-card-icon">{icon}</span>
              </div>
              <strong>{used} / {limit}</strong>
              <div className="usage-meter" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${label} usage`}>
                <div className="usage-meter-fill" style={{ width: `${pct}%` }} />
              </div>
            </article>
          );
        })}
      </section>
      <section className="panel subscription-invoices">
        <h2 className="section-title">ClinicOS subscription invoices</h2>
        <p className="muted-copy" style={{ marginBottom: 12 }}>
          Separate from patient invoices and clinic payment records.
        </p>
        {subscription.invoices.map((invoice) => (
          <article className="list-row" key={invoice.id}>
            <div>
              <strong className="mono">{invoice.invoiceNumber}</strong>
              <span>Due {new Date(invoice.dueAt).toLocaleDateString()}</span>
            </div>
            <div className="button-group">
              <strong className="tabular-nums">₹{invoice.amount}</strong>
              <StatusPill status={invoice.status} />
            </div>
          </article>
        ))}
        {!subscription.invoices.length && (
          <div className="empty-state">
            <strong>No subscription invoices</strong>
            <span>SaaS billing invoices will appear here when issued.</span>
          </div>
        )}
      </section>
    </>
  );
}
