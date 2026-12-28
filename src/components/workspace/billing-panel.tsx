"use client";

import type { FormEvent } from "react";
import { payload } from "./api-client";
import { formField } from "./form-field";
import { StatusPill } from "./status-pill";
import type { Invoice, Patient, Payment } from "./types";

export function BillingPanel({
  base,
  branchId,
  role,
  patients,
  invoices,
  onSubmit,
  onRecordPayment,
  onStartCheckout,
  onRequestRefund,
  onReviewRefund,
}: {
  base: string;
  branchId: string;
  role: string;
  patients: Patient[];
  invoices: Invoice[];
  onSubmit: (
    event: FormEvent<HTMLFormElement>,
    path: string,
    success: string,
    options?: { method?: string; body?: unknown },
  ) => Promise<void>;
  onRecordPayment: (invoice: Invoice) => Promise<void>;
  onStartCheckout: (invoice: Invoice) => Promise<void>;
  onRequestRefund: (invoice: Invoice, payment: Payment, remainingPaise: number) => Promise<void>;
  onReviewRefund: (refundId: string, decision: "APPROVE" | "REJECT") => Promise<void>;
}) {
  return (
    <>
      <section className="panel">
        <h2 className="section-title">Create an invoice</h2>
        <form
          className="module-form module-form-wide"
          onSubmit={(event) => {
            const data = payload(event.currentTarget);
            void onSubmit(event, `${base}/invoices`, "Invoice created.", {
              body: {
                branchId,
                patientId: data.patientId,
                items: [{ description: data.description, quantity: 1, unitPrice: Number(data.unitPrice) }],
                discount: Number(data.discount || 0),
                taxRate: Number(data.taxRate || 0),
              },
            });
          }}
        >
          <label className="field">
            Patient
            <select name="patientId" required defaultValue="">
              <option value="" disabled>Select patient</option>
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.patientNumber} · {patient.fullName}
                </option>
              ))}
            </select>
          </label>
          {formField("Service", "description", "text", true)}
          {formField("Amount (INR)", "unitPrice", "number", true)}
          {formField("Discount (INR)", "discount", "number")}
          {formField("Tax rate (%)", "taxRate", "number")}
          <button className="primary-button" type="submit">Create invoice</button>
        </form>
      </section>
      <section className="panel">
        <div className="panel-header">
          <h2 className="section-title">Invoices</h2>
          <span className="muted-copy tabular-nums">{invoices.length} records</span>
        </div>
        {invoices.length ? (
          <div className="table-wrap" role="region" aria-label="Invoices" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Patient</th>
                  <th>Status</th>
                  <th className="num-col">Total</th>
                  <th className="num-col">Due</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td>
                      <strong className="mono">{invoice.invoiceNumber}</strong>
                    </td>
                    <td>
                      <strong>{invoice.patient.fullName}</strong>
                      <small><span className="code-chip">{invoice.patient.patientNumber}</span></small>
                    </td>
                    <td>
                      <StatusPill status={invoice.status} />
                    </td>
                    <td className="num-col">₹{invoice.total}</td>
                    <td className="num-col">
                      <strong style={{ color: Number(invoice.outstanding) > 0 ? "var(--warning-ink)" : "var(--success-ink)" }}>
                        ₹{invoice.outstanding}
                      </strong>
                    </td>
                    <td className="action-cell">
                      {Number(invoice.outstanding) > 0 ? (
                        <div className="button-group">
                          <button className="small-button" type="button" onClick={() => void onRecordPayment(invoice)}>
                            Record cash
                          </button>
                          <button
                            className="small-button secondary-button"
                            type="button"
                            onClick={() => void onStartCheckout(invoice)}
                          >
                            Online checkout
                          </button>
                        </div>
                      ) : (
                        <span className="muted-copy">Settled</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <strong>No invoices created yet</strong>
            <span>Create an invoice above to record cash or Razorpay payments.</span>
          </div>
        )}
        {invoices.some((invoice) => invoice.refunds.some((refund) => refund.status === "PENDING")) && (
          <div className="refund-queue">
            <h3>Refund approvals</h3>
            {invoices.flatMap((invoice) =>
              invoice.refunds
                .filter((refund) => refund.status === "PENDING")
                .map((refund) => (
                  <article className="list-row" key={refund.id}>
                    <div>
                      <strong>
                        <span className="code-chip">{invoice.invoiceNumber}</span> · ₹{refund.amount}
                      </strong>
                      <span>{refund.reason}</span>
                    </div>
                    {["OWNER", "ORG_ADMIN"].includes(role) && (
                      <div className="button-group">
                        <button className="small-button" type="button" onClick={() => void onReviewRefund(refund.id, "APPROVE")}>
                          Approve
                        </button>
                        <button
                          className="small-button secondary-button"
                          type="button"
                          onClick={() => void onReviewRefund(refund.id, "REJECT")}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </article>
                )),
            )}
          </div>
        )}
        {["OWNER", "ORG_ADMIN", "BRANCH_MANAGER", "ACCOUNTANT"].includes(role) &&
          invoices.some((invoice) => invoice.payments.some((payment) => payment.status === "COMPLETED")) && (
            <div className="refund-queue">
              <h3>Request a refund</h3>
              {invoices.flatMap((invoice) =>
                invoice.payments
                  .filter((payment) => payment.status === "COMPLETED")
                  .map((payment) => {
                    const reservedPaise = invoice.refunds
                      .filter(
                        (refund) =>
                          refund.paymentId === payment.id &&
                          ["PENDING", "PROCESSING", "REFUNDING", "REFUNDED"].includes(refund.status),
                      )
                      .reduce((sum, refund) => sum + Math.round(Number(refund.amount) * 100), 0);
                    const remainingPaise = Math.round(Number(payment.amount) * 100) - reservedPaise;
                    return remainingPaise > 0 ? (
                      <article className="list-row" key={payment.id}>
                        <div>
                          <strong className="tabular-nums">
                            <span className="code-chip">{invoice.invoiceNumber}</span> · ₹{(remainingPaise / 100).toFixed(2)} refundable
                          </strong>
                          <span>{payment.method.replaceAll("_", " ")}</span>
                        </div>
                        <button
                          className="small-button secondary-button"
                          type="button"
                          onClick={() => void onRequestRefund(invoice, payment, remainingPaise)}
                        >
                          Request refund
                        </button>
                      </article>
                    ) : null;
                  }),
              )}
            </div>
          )}
      </section>
    </>
  );
}
