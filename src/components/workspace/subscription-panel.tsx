"use client";

import type { Subscription, SubscriptionUsage } from "./types";

export function SubscriptionPanel({
  subscription,
  usage,
}: {
  subscription: Subscription;
  usage: SubscriptionUsage;
}) {
  return (
    <>
      <section className="welcome-card">
        <div>
          <p className="eyebrow">Current subscription</p>
          <h2>{subscription.plan.name}</h2>
          <p>
            Status: {subscription.status.replaceAll("_", " ")} · Started{" "}
            {new Date(subscription.startsAt).toLocaleDateString()}
          </p>
          {subscription.endsAt && (
            <p>Renewal or expiry: {new Date(subscription.endsAt).toLocaleDateString()}</p>
          )}
          {subscription.graceEndsAt && (
            <p>Grace period ends: {new Date(subscription.graceEndsAt).toLocaleDateString()}</p>
          )}
        </div>
        <span className="status-pill">{subscription.status}</span>
      </section>
      <h2 className="section-title">Plan usage</h2>
      <section className="stat-grid">
        {(
          [
            ["Branches", usage.branches, subscription.plan.maxBranches],
            ["Doctors", usage.doctors, subscription.plan.maxDoctors],
            ["Staff", usage.staff, subscription.plan.maxStaff],
          ] as const
        ).map(([label, used, limit]) => (
          <article className="stat-card" key={label}>
            <span>{label}</span>
            <strong>{used} / {limit}</strong>
          </article>
        ))}
      </section>
      <section className="panel subscription-invoices">
        <h2 className="section-title">ClinicOS subscription invoices</h2>
        <p className="muted-copy">
          These are separate from patient invoices and clinic payment records.
        </p>
        {subscription.invoices.map((invoice) => (
          <article className="list-row" key={invoice.id}>
            <div>
              <strong>{invoice.invoiceNumber}</strong>
              <span>Due {new Date(invoice.dueAt).toLocaleDateString()}</span>
            </div>
            <span>₹{invoice.amount} · {invoice.status}</span>
          </article>
        ))}
        {!subscription.invoices.length && (
          <p className="muted-copy">No subscription invoices have been issued.</p>
        )}
      </section>
    </>
  );
}
