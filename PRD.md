# ClinicOS — Product Requirements Document

**Version:** 1.0  
**Date:** 23 December 2026  
**Status:** Product requirements baseline — pending technical design  
**Product Type:** Multi-tenant Clinic Management SaaS  
**Initial Market:** India  
**Working Product Name:** ClinicOS

---

# 1. Executive Summary

ClinicOS is a multi-tenant, multi-branch clinic management SaaS platform designed to help independent clinics and clinic chains manage their daily operations through a centralized application.

The platform will provide a unified system for:

- Patient registration and patient records.
- Doctor and staff management.
- Appointment scheduling and booking.
- Consultation and medical record management.
- Prescriptions.
- Billing, invoicing and payments.
- Medical document management.
- Staff attendance and leave management.
- Notifications and reminders.
- Organization-level and branch-level reporting.
- SaaS subscriptions and platform administration.

ClinicOS will support both single-branch independent clinics and multi-branch clinic organizations.

The platform will follow a multi-tenant architecture in which each organization has isolated operational data, while its authorized users can access shared information across the organization's branches according to their permissions.

The primary objective is to create a secure, scalable and modular clinic management platform that can grow from a small independent clinic to a large clinic chain without requiring a fundamental architectural redesign.

# 2. Product Vision

To provide clinics with one centralized platform for managing their patients, doctors, appointments, consultations, finances and administrative operations.

ClinicOS should reduce manual administrative work, improve operational visibility and make patient information easier to manage across authorized clinic locations.

## 2.1 Target Customers

### Independent clinics

- Single-branch clinics.
- Multiple doctors.
- Shared reception and administration.
- Clinics looking to digitize their daily operations.

### Clinic chains

- Multiple branches.
- Centralized organization administration.
- Branch-specific operations.
- Consolidated financial and operational reporting.
- Shared patient identity with controlled medical-record access.

### Initial specialty coverage

The platform should support general-purpose clinic workflows while allowing consultation templates to be customized for specialties such as:

- General medicine.
- Dentistry.
- Dermatology.
- Physiotherapy.
- Other outpatient specialties.

# 3. Product Architecture and Organizational Structure

## 3.1 Multi-tenant hierarchy

ClinicOS will use the following organizational hierarchy:

SaaS Platform → Organization → Branch → Users and Operational Records

### SaaS Platform

The top-level platform operated by the ClinicOS team.

Responsibilities:

- Organization onboarding.
- Subscription and plan management.
- Platform administration.
- Subscription enforcement.
- Platform-wide monitoring.
- Platform-level support and administration.

### Organization

Represents an independent clinic or clinic group.

An organization may contain one or multiple branches.

Each organization has:

- Organization profile.
- Subscription.
- Staff and doctor directory.
- Shared patient identity.
- Organization-level configurations.
- Billing configuration.
- Notification configuration.
- Access and permission policies.

### Branch

Represents an individual clinic location.

Each branch has:

- Branch profile and address.
- Assigned doctors and staff.
- Appointment schedules.
- Branch-specific operations.
- Branch-level reports.
- Branch configuration.

An independent clinic is represented as an organization with one branch.

A clinic chain is represented as one organization containing multiple branches.

## 3.2 Tenant isolation

Every organization must have strict data isolation.

Users belonging to one organization must not be able to access another organization's records unless they have explicitly authorized platform-level privileges.

Tenant identification and authorization must be enforced on the backend.

Frontend filtering is not sufficient for tenant isolation.

## 3.3 Patient identity across branches

Patient identity will be shared at the organization level.

Medical records and consultation information will have separate access restrictions.

The system must distinguish between:

- Patient identity.
- Medical records.
- Appointments.
- Consultations.
- Prescriptions.
- Documents.

A patient visiting multiple branches of the same organization should not need duplicate patient profiles.

However, access to medical information must follow the organization's permissions and applicable consent policies.

Automatic patient merging based only on matching names or unverified mobile numbers must not be allowed.

# 4. User Roles and Access Control

ClinicOS will use a hybrid Role-Based Access Control (RBAC) model.

The system will provide predefined roles, customizable permissions and the ability to create custom roles.

## 4.1 Default roles

### 1. SaaS Super Admin

Platform-level administration.

Responsibilities:

- Manage organizations.
- Manage subscriptions and plans.
- Monitor platform health.
- Manage platform-wide settings.
- View platform-level usage and analytics.
- Handle administrative support operations.

### 2. Organization Owner / Admin

Organization-level administration.

Responsibilities:

- Manage branches.
- Manage doctors and staff.
- Configure organization settings.
- View consolidated reports.
- Manage organization-level permissions.
- Manage clinic billing configurations.
- Oversee branch operations.

### 3. Branch Manager

Branch-level administration.

Responsibilities:

- Manage branch staff.
- Monitor appointments.
- Manage branch operations.
- Review attendance.
- Manage leave approvals where authorized.
- View branch reports.

### 4. Doctor

Clinical operations.

Responsibilities:

- View assigned appointments.
- Access authorized patient records.
- Record consultations.
- Create prescriptions.
- Review patient documents.
- Manage follow-up information.

### 5. Receptionist

Front-desk operations.

Responsibilities:

- Register patients.
- Book appointments.
- Check in patients.
- Manage appointment statuses.
- Record walk-ins.
- Generate invoices where permitted.
- Record payments where permitted.

### 6. Accountant

Financial operations.

Responsibilities:

- Manage invoices.
- Record payments.
- Track outstanding balances.
- Process authorized refunds.
- Access financial reports.

### 7. Custom Roles

Organization administrators may create roles with selected permissions.

## 4.2 Permission scopes

Permissions must support:

- Organization scope.
- Branch scope.
- Assigned-record scope.

Examples:

- A doctor can access their assigned clinical records.
- A branch manager can view records and reports within their branch, subject to clinical permissions.
- An organization admin can access consolidated operational information.
- An accountant can access financial information without automatically receiving access to medical notes.

## 4.3 Security requirements

- All protected backend endpoints must verify permissions.
- Access must be restricted by tenant and branch.
- Sensitive permission changes must be logged.
- Role changes must be auditable.
- Users must not gain access by manipulating frontend requests.
- Default roles must be configurable without weakening platform security.

# 5. Doctor and Staff Management

## 5.1 Doctor profiles

The system must maintain a centralized doctor profile within an organization.

Doctor profiles should contain:

- Name.
- Contact information.
- Professional details.
- Specialization.
- Registration details where applicable.
- Organization association.
- Branch assignment.
- Account status.

## 5.2 Doctor-branch association

The approved initial model is one active branch assignment per doctor within an organization.

A doctor should have one profile rather than duplicate profiles for different branches.

When a doctor transfers branches:

- The active branch assignment changes.
- Historical assignments remain recorded.
- Existing appointments retain their original branch association.
- Existing consultations and clinical records remain linked to their original context.

## 5.3 Staff profiles

Staff profiles should contain:

- Name.
- Contact details.
- Assigned role.
- Department or functional area.
- Branch assignment.
- Employment status.
- Attendance and leave information.

# 6. Patient Management

## 6.1 Patient registration

Authorized users must be able to register patients.

Patient profiles should contain:

- Unique patient identifier.
- Full name.
- Mobile number.
- Email address, if available.
- Date of birth or age.
- Gender, where required.
- Address.
- Emergency contact, where applicable.
- Registration date.
- Organization association.

The application must support searching patients by suitable identifiers.

## 6.2 Patient identity

- Patient identity is shared across branches within an organization.
- Patient records must not be automatically merged using names alone.
- Unverified phone numbers must not be treated as sufficient proof of identity.
- Duplicate detection should assist authorized users without silently merging records.

## 6.3 Patient medical history

The patient profile should provide an organized view of:

- Previous consultations.
- Diagnoses.
- Prescriptions.
- Follow-up information.
- Medical documents.
- Appointment history.

Clinical information must remain subject to role-based and record-level permissions.

# 7. Appointment Management

## 7.1 Appointment booking

ClinicOS will support both internal and patient-facing appointment booking.

### Internal booking

Receptionists and other authorized staff can create appointments from the application dashboard.

### Online booking

Patients can book appointments through a public booking interface.

Both booking methods must use the same centralized scheduling and validation engine.

## 7.2 Appointment scheduling model

The approved scheduling approach is manual and flexible.

Receptionists should be able to create appointments using flexible start and end times rather than being restricted to fixed predefined appointment durations.

The system must still consider:

- Doctor availability.
- Working hours.
- Breaks.
- Approved leave.
- Existing appointments.
- Branch assignment.
- Scheduling conflicts.

For public online booking, the clinic must configure availability windows or rules so patients can select available times.

## 7.3 Appointment statuses

Recommended statuses:

- Booked.
- Confirmed.
- Checked In.
- In Consultation.
- Completed.
- Cancelled.
- No Show.

Status transitions must be validated by the backend.

## 7.4 Appointment requirements

- Prevent overlapping appointments for the same doctor where scheduling rules prohibit them.
- Validate availability at the time of booking.
- Prevent double booking through concurrency-safe backend operations.
- Support appointment cancellation.
- Maintain appointment history.
- Support walk-in registration.
- Allow authorized rescheduling.
- Send relevant notifications.
- Maintain branch and doctor associations.

## 7.5 Appointment and consultation separation

An appointment represents a scheduled interaction.

A consultation represents an actual clinical encounter.

An appointment may exist without a consultation if the patient does not attend.

A consultation may be recorded for a walk-in patient.

# 8. Patient Portal and Online Booking

The initial product will include lightweight patient-facing functionality, not a full patient dashboard.

## 8.1 Patient-facing features

- Public appointment booking page.
- Doctor and branch selection.
- Available appointment selection.
- Patient contact information.
- OTP-based mobile verification.
- Booking confirmation.
- Appointment reminders.
- Secure appointment information links where required.

## 8.2 Excluded patient portal features

- Full medical history dashboard.
- Patient family accounts.
- Patient-doctor messaging.
- Video consultations.
- Full prescription repository.
- Patient self-service medical document uploads.

These may be considered in later releases.

# 9. Consultation and Medical Record Management

## 9.1 Consultation model

Consultation records will use a hybrid structure:

- Structured clinical fields for consistent data.
- Free-text notes for clinical flexibility.
- Configurable templates for different specialties.

## 9.2 Consultation information

A consultation may contain:

- Consultation ID.
- Patient ID.
- Doctor ID.
- Branch ID.
- Appointment ID, if applicable.
- Consultation date and time.
- Symptoms and complaints.
- Diagnosis.
- Vitals, where relevant.
- Clinical notes.
- Treatment plan.
- Prescription.
- Follow-up recommendation.
- Consultation status.

## 9.3 Consultation workflow

1. Doctor opens the patient record.
2. Doctor reviews available history.
3. Doctor records symptoms and findings.
4. Doctor enters diagnosis.
5. Doctor adds treatment and prescription details.
6. Doctor adds follow-up instructions.
7. Doctor saves the consultation.
8. Doctor finalizes the record when complete.

## 9.4 Consultation status

Support:

- Draft.
- Finalized.

Finalized consultations must not be silently overwritten.

Corrections or amendments must maintain a history of changes and identify the user responsible.

## 9.5 Specialty templates

The system should support configurable consultation templates.

Examples:

- General medicine.
- Dental consultation.
- Dermatology.
- Physiotherapy.

Templates should not require separate consultation engines.

## 9.6 Clinical and financial separation

A consultation may be completed even when payment remains pending.

Clinical completion and financial settlement must be independent workflows.

# 10. Prescription Management

Prescription management is included in the MVP.

Prescriptions must support structured medicine entries and relevant treatment instructions.

Prescription information should include:

- Medicine name.
- Dosage.
- Frequency.
- Duration.
- Route or instructions, where relevant.
- Additional doctor instructions.

Prescriptions must be linked to:

- Patient.
- Doctor.
- Consultation.
- Organization.
- Branch.

The platform must distinguish prescription creation from medicine dispensing or sale.

## Excluded pharmacy features

- Pharmacy inventory.
- Medicine stock tracking.
- Batch and expiry management.
- Supplier management.
- Medicine dispensing.
- Pharmacy sales and billing.
- Low-stock alerts.

These belong to a future pharmacy module.

# 11. Billing and Invoice Management

Advanced clinic billing is included in the MVP.

## 11.1 Billing functionality

- Generate invoices.
- Manage consultation charges.
- Manage service charges.
- Apply discounts.
- Support applicable taxes.
- Generate receipts.
- Download invoice PDFs.
- Track outstanding balances.
- Support partial payments.
- Support multiple payments against an invoice.
- Manage refunds with appropriate authorization.

## 11.2 Invoice structure

An invoice should contain:

- Invoice ID.
- Organization.
- Branch.
- Patient.
- Invoice date.
- Invoice line items.
- Subtotal.
- Discount.
- Applicable taxes.
- Total amount.
- Paid amount.
- Outstanding balance.
- Invoice status.

## 11.3 Invoice statuses

- Draft.
- Issued.
- Partially Paid.
- Paid.
- Cancelled.
- Refunded or Partially Refunded, where applicable.

## 11.4 Payment methods

The application must support recording:

- Cash.
- UPI.
- Card.
- Bank transfer.

## 11.5 Financial permissions

Financial operations must follow RBAC.

Examples:

- Receptionists may record payments if authorized.
- Accountants may manage financial records.
- Branch managers may view branch-level financial reports.
- Organization admins may view consolidated reports.

Discounts and refunds must support approval rules and audit trails.

# 12. Payment Gateway Integration

Both offline payment tracking and online payment gateway integration are required.

## 12.1 Offline payments

Authorized staff can record payments collected at the clinic.

The system must support:

- Payment amount.
- Payment method.
- Transaction reference where applicable.
- Payment date.
- Recording user.
- Associated invoice.

## 12.2 Online payments

Patients should be able to make online payments during eligible online booking workflows.

Potential providers include Razorpay, Cashfree or other suitable Indian payment gateways.

The final provider is to be selected during technical planning.

## 12.3 Payment workflow

1. The system creates an applicable payment request.
2. The patient initiates payment.
3. The gateway processes the transaction.
4. The backend receives the gateway notification.
5. The backend verifies the transaction and signature.
6. The payment record is updated.
7. The invoice balance is recalculated.
8. A receipt or confirmation is generated.

## 12.4 Payment security

- Verify gateway signatures server-side.
- Handle repeated webhooks safely.
- Prevent duplicate payment records through idempotency.
- Support failed and pending transactions.
- Support transaction reconciliation.
- Never store raw card credentials.
- Maintain payment and refund histories.

## 12.5 Financial data separation

Clinic billing and ClinicOS SaaS subscription billing must be separate modules.

A patient payment must never be treated as a SaaS subscription payment.

# 13. Medical Document Management

Complete internal document management is included in the MVP.

## 13.1 Supported document categories

- Blood reports.
- Pathology reports.
- X-rays and imaging reports.
- Previous prescriptions.
- Medical certificates.
- Referral documents.
- Other relevant medical files.

## 13.2 Document functionality

- Upload documents.
- Categorize documents.
- Associate documents with patient records.
- Link documents to consultations or appointments.
- Preview supported formats.
- Download documents.
- Search and filter documents.
- Track upload history.
- Record uploader and upload date.
- Maintain document activity history.

## 13.3 Storage architecture

Document metadata should be stored in the relational database.

Actual document files should be stored in private object storage.

Potential storage providers include:

- Cloudflare R2.
- Amazon S3.
- Other compatible object-storage providers.

## 13.4 Document security

- Private storage access.
- Short-lived signed download links.
- File type validation.
- File size restrictions.
- Malware scanning.
- Encryption in transit and at rest.
- Role-based document access.
- Audit logging for sensitive document operations.
- Retention and deletion policies.

Patient self-service document uploads are excluded from the initial release.

# 14. Notification Management

ClinicOS will support multiple communication channels:

- WhatsApp.
- SMS.
- Email.

## 14.1 Notification use cases

- Appointment confirmation.
- Appointment reminders.
- Appointment cancellation.
- Appointment rescheduling.
- Payment confirmation.
- Invoice and receipt notifications.
- Follow-up reminders.
- Staff-related notifications.
- Leave request updates.

## 14.2 Notification architecture

A centralized notification service should be used by the relevant modules.

The service should support:

- Message templates.
- Organization-level defaults.
- Branch-level overrides.
- User communication preferences.
- Scheduling.
- Delivery status tracking.
- Retry mechanisms.
- Provider adapters.
- Usage and cost tracking.

## 14.3 Asynchronous processing

Notifications should be processed using background jobs.

Appointment booking and other primary workflows must not wait for an external messaging provider to respond.

## 14.4 Privacy and consent

- Respect communication preferences and applicable consent requirements.
- Use approved WhatsApp templates where required.
- Keep transactional notifications separate from marketing communications.
- Avoid sending sensitive medical information through ordinary notification messages.
- Protect communication credentials.

# 15. Dashboard and Analytics

The platform will use predefined role-specific dashboards.

Customizable dashboards and widget builders are not part of the MVP.

## 15.1 SaaS Super Admin Dashboard

- Total organizations.
- Active and expired subscriptions.
- Platform usage.
- Organization onboarding.
- Platform health.
- Subscription revenue and platform-level statistics.

## 15.2 Organization Admin Dashboard

- Total appointments.
- Total patients.
- Organization-wide revenue.
- Outstanding payments.
- Branch performance.
- Doctor performance.
- Staff overview.
- Operational statistics.

## 15.3 Branch Manager Dashboard

- Branch appointments.
- Branch patient registrations.
- Staff attendance.
- Leave information.
- Branch collections.
- Branch operational statistics.

## 15.4 Doctor Dashboard

- Today's appointments.
- Upcoming appointments.
- Patient information.
- Pending consultations.
- Follow-ups.
- Personal consultation statistics.

## 15.5 Receptionist Dashboard

- Daily appointments.
- Patient registration.
- Walk-in registration.
- Appointment check-in.
- Appointment status management.
- Payment collection where authorized.

## 15.6 Accountant Dashboard

- Daily collections.
- Invoices.
- Outstanding balances.
- Refunds.
- Payment reconciliation.
- Financial reports.

All dashboards must respect tenant, branch and role permissions.

# 16. Patient Queue and Waiting Room

A dedicated queue management module is explicitly excluded from the MVP.

The application will not initially provide:

- Automatic token generation.
- Live waiting-room displays.
- Estimated waiting times.
- Priority queue management.
- Doctor-wise waiting lists.
- Queue analytics.

However, appointment check-in remains part of the MVP.

Receptionists must be able to mark patients as arrived, and doctors must be able to see their relevant appointment information.

Walk-in patients must still be supported through appointment and consultation workflows.

# 17. Staff Attendance and Leave Management

Staff attendance and leave management are included in the MVP.

## 17.1 Attendance functionality

- Staff check-in.
- Staff check-out.
- Attendance history.
- Present status.
- Absent status.
- Late status.
- Half-day status.
- Working-hour summaries.
- Branch-wise attendance reports.
- Authorized manual corrections.

## 17.2 Leave management

- Staff leave requests.
- Leave approval.
- Leave rejection.
- Leave history.
- Leave balances, according to configured policy.
- Manager approval permissions.

## 17.3 Attendance capture methods

The platform will use a hybrid attendance architecture.

Supported methods in the planned architecture:

- ClinicOS dashboard.
- QR code.
- PIN-based kiosk.
- Biometric devices.
- NFC devices.

The initial software release should prioritize dashboard attendance and manual corrections.

Additional device integrations can be introduced progressively.

## 17.4 Device integration architecture

All attendance capture methods should use a common attendance processing workflow.

The system should include:

- Attendance API.
- Device integration layer.
- Provider-specific adapters.
- Staff identity validation.
- Branch validation.
- Duplicate-event detection.
- Timestamp validation.
- Central attendance records.

Device events must be authenticated.

Offline synchronization should be supported where the hardware and provider integration permit it.

## 17.5 Privacy

Avoid storing raw fingerprint templates or face images unnecessarily.

Prefer secure vendor-side verification or suitable device integration methods.

Biometric processing must be subject to appropriate privacy, security and legal review.

## 17.6 Excluded HRMS features

- Payroll.
- Salary calculation.
- PF/ESIC processing.
- Overtime payment.
- Advanced shift rostering.
- Employee performance management.

# 18. SaaS Subscription Management

ClinicOS will use a hybrid subscription model.

The subscription will belong to an organization rather than an individual branch.

## 18.1 Subscription model

The pricing structure will include:

- Base subscription.
- Included branch allowance.
- Included doctor allowance.
- Included staff allowance.
- Additional charges for exceeding configured limits.

Exact prices and plan limits are to be finalized separately.

## 18.2 Example plan structure

Illustrative plan names:

### Starter

Designed for small independent clinics.

### Professional

Designed for growing clinics with multiple doctors or branches.

### Enterprise

Designed for large clinic chains with customized limits and requirements.

## 18.3 Subscription functionality

- Plan management.
- Feature entitlements.
- Subscription activation.
- Subscription expiry.
- Monthly billing.
- Annual billing.
- Renewals.
- Upgrades.
- Downgrades.
- Cancellations.
- Subscription invoices.
- Payment history.
- Optional trial periods.

## 18.4 Entitlement enforcement

Subscription limits must be enforced by the backend.

Examples:

- Maximum branch count.
- Maximum doctor count.
- Maximum staff accounts.
- Enabled modules.
- Other configurable plan restrictions.

Limits should be configurable through a centralized entitlement system.

They should not be hardcoded throughout the application.

## 18.5 Subscription and clinic billing separation

SaaS billing must remain separate from clinic patient billing.

The two modules should have independent:

- Invoices.
- Payment records.
- Refund records.
- Reporting.
- Authorization rules.

# 19. Subscription Expiry and Access Policy

**Status: Open product decision.**

Four policies were considered:

1. Immediate restriction.
2. Grace period followed by restriction.
3. Read-only access after expiry.
4. Grace period followed by read-only access.

The recommended approach during discovery was option 4:

- Normal access during a configurable grace period.
- Renewal reminders.
- Read-only access after the grace period.
- Data preservation.
- A clear renewal and export process.

However, this recommendation has not yet been explicitly approved.

The final expiry policy must define:

- Grace-period duration.
- What actions remain available during read-only mode.
- Whether data export is permitted.
- How overdue payments are handled.
- What happens after prolonged non-renewal.
- Data retention and deletion rules.

Because the platform stores medical information, subscription expiry must not result in accidental loss of patient records.

# 20. Functional Requirements Summary

| ID | Module | Requirement | Priority |
|---|---|---|---|
| FR-01 | Platform | Multi-tenant organization management | Must |
| FR-02 | Organization | Multi-branch support | Must |
| FR-03 | Security | Hybrid RBAC and permission scopes | Must |
| FR-04 | Staff | Doctor and staff profiles | Must |
| FR-05 | Patients | Centralized patient registration | Must |
| FR-06 | Patients | Controlled cross-branch record access | Must |
| FR-07 | Appointments | Internal appointment booking | Must |
| FR-08 | Appointments | Public online booking | Must |
| FR-09 | Appointments | Flexible scheduling and conflict prevention | Must |
| FR-10 | Appointments | Walk-ins and check-in | Must |
| FR-11 | Clinical | Consultation management | Must |
| FR-12 | Clinical | Specialty-based templates | Must |
| FR-13 | Clinical | Structured prescriptions | Must |
| FR-14 | Billing | Invoice and billing management | Must |
| FR-15 | Payments | Offline payment tracking | Must |
| FR-16 | Payments | Online gateway integration | Must |
| FR-17 | Documents | Medical document management | Must |
| FR-18 | Notifications | WhatsApp, SMS and email integration | Must |
| FR-19 | Dashboards | Role-specific dashboards | Must |
| FR-20 | Attendance | Staff attendance | Must |
| FR-21 | Attendance | Staff leave management | Must |
| FR-22 | Attendance | Hybrid device integration architecture | Must |
| FR-23 | SaaS | Subscription and plan management | Must |
| FR-24 | SaaS | Backend entitlement enforcement | Must |
| FR-25 | Queue | Dedicated waiting-room management | Excluded |
| FR-26 | Pharmacy | Pharmacy inventory and sales | Future |
| FR-27 | Patient Portal | Full patient dashboard | Future |
| FR-28 | HRMS | Payroll and advanced HRMS | Future |
| FR-29 | Documents | Patient self-service uploads | Future |
| FR-30 | Analytics | Customizable dashboard builder | Future |

# 21. Core Data Model

The following represents the proposed logical data model. Exact tables, fields, indexes and relationships must be finalized during technical design.

## 21.1 Platform and tenancy

- organizations
- branches
- users
- user_organization_memberships
- roles
- permissions
- role_permissions
- user_role_assignments

## 21.2 Doctor and staff management

- doctor_profiles
- doctor_branch_assignments
- staff_profiles
- staff_branch_assignments
- departments

## 21.3 Patients

- patients
- patient_contacts
- patient_identifiers
- patient_access_policies

## 21.4 Appointments

- appointments
- appointment_status_history
- doctor_availability
- doctor_breaks
- doctor_leaves
- booking_settings

## 21.5 Clinical records

- consultations
- consultation_templates
- consultation_template_fields
- consultation_notes
- diagnoses
- vitals
- prescriptions
- prescription_items
- follow_ups

## 21.6 Billing and payments

- invoices
- invoice_items
- payments
- payment_transactions
- refunds
- payment_gateway_events

## 21.7 Documents

- documents
- document_categories
- document_access_logs
- document_versions or document_activity_history

## 21.8 Notifications

- notification_templates
- notification_preferences
- notification_jobs
- notification_delivery_logs
- notification_provider_configs

## 21.9 Attendance and leave

- attendance_records
- attendance_events
- attendance_devices
- attendance_device_integrations
- leave_requests
- leave_policies
- leave_balances

## 21.10 SaaS subscriptions

- subscription_plans
- plan_entitlements
- organization_subscriptions
- subscription_invoices
- subscription_payments
- subscription_events

## 21.11 Audit and operations

- audit_logs
- authentication_logs
- security_events
- system_events

## 21.12 Data modelling principles

- Operational records must be associated with the correct organization.
- Branch-specific records must retain their branch association.
- Patient identity must be distinct from clinical encounters.
- Appointments must be distinct from consultations.
- Invoices must be distinct from payments.
- Payment transactions must be distinct from refunds.
- Subscription billing must be separate from clinic billing.
- Historical relationships must be retained where necessary.
- Sensitive records must not be physically or logically exposed across tenants.

# 22. Key Business Workflows

## 22.1 Organization onboarding

1. ClinicOS administrator or approved onboarding process creates an organization.
2. Organization profile is configured.
3. Initial branch is created.
4. Organization owner account is created.
5. Subscription plan is assigned.
6. Owner configures staff and roles.
7. Doctors are registered.
8. Appointment and notification settings are configured.
9. Organization becomes operational.

## 22.2 Patient appointment workflow

1. Patient or receptionist selects a branch.
2. Doctor and available time are selected.
3. Patient details are entered or an existing patient is identified.
4. OTP verification is performed for eligible online bookings.
5. Scheduling engine validates availability.
6. Appointment is created.
7. Payment is requested if applicable.
8. Appointment confirmation and reminders are sent.
9. Patient arrives.
10. Receptionist marks the patient as checked in.
11. Doctor conducts consultation.
12. Appointment and consultation statuses are updated.

## 22.3 Consultation workflow

1. Doctor opens an appointment or walk-in patient.
2. Doctor reviews permitted patient history.
3. Doctor records clinical information.
4. Doctor adds diagnosis and treatment.
5. Doctor creates a prescription.
6. Doctor adds follow-up instructions.
7. Consultation is saved as draft or finalized.
8. Clinical history is updated.

## 22.4 Billing workflow

1. Authorized user creates an invoice.
2. Invoice items and applicable taxes are calculated.
3. Patient makes payment.
4. Payment is recorded through offline entry or gateway integration.
5. Invoice balance is updated.
6. Receipt is generated.
7. Refunds, if necessary, follow the authorized approval process.

## 22.5 Staff attendance workflow

1. Staff initiates check-in through a supported method.
2. Attendance event reaches the backend.
3. Staff and branch identity are validated.
4. Duplicate events are checked.
5. Attendance record is created or updated.
6. Staff checks out later.
7. Working hours are calculated.
8. Attendance reports are updated.

## 22.6 Subscription workflow

1. Organization selects a subscription plan.
2. Subscription is created.
3. Payment is processed.
4. Entitlements are activated.
5. Organization uses the platform.
6. Usage is checked against plan limits.
7. Renewal reminders are sent.
8. Subscription is renewed, upgraded, downgraded or cancelled according to policy.

# 23. Non-Functional Requirements

## 23.1 Security

- Secure authentication.
- Strong password hashing.
- Secure session management.
- Tenant isolation.
- Backend permission enforcement.
- Protection against common web vulnerabilities.
- Secure file access.
- Secure payment integration.
- Rate limiting.
- Audit logging.
- Secure secret management.

## 23.2 Privacy and data protection

The product is intended for the Indian market.

The design must undergo appropriate legal and privacy review for applicable requirements, including the Digital Personal Data Protection framework and relevant healthcare obligations.

The application should support:

- Purpose-appropriate data collection.
- Consent and preference management where required.
- Access restrictions.
- Data correction workflows.
- Retention policies.
- Secure deletion workflows where legally appropriate.
- Auditability of sensitive operations.

No claim of regulatory compliance should be made until the implementation and required organizational processes have been independently reviewed.

## 23.3 Performance

Initial engineering targets:

- Common dashboard and patient-list requests should aim for sub-2-second response times under normal operating conditions.
- Search should support pagination and appropriate database indexing.
- Long-running operations should use background processing.
- External notification and payment providers should not block unrelated core operations.
- File uploads should support appropriate size limits and progress feedback.

These are initial engineering targets and should be validated through load testing.

## 23.4 Availability and reliability

- Automated database backups.
- Tested restore procedures.
- Monitoring and error tracking.
- Health checks.
- Background-job retry mechanisms.
- Idempotent processing for critical events.
- Graceful handling of external service failures.

## 23.5 Scalability

The architecture should support:

- More organizations.
- More branches.
- More doctors and staff.
- Growing patient records.
- Increased appointment volume.
- More document storage.
- Additional notification providers.
- Additional payment gateways.
- New modules.

## 23.6 Maintainability

- Modular backend architecture.
- Clear module boundaries.
- Centralized authorization.
- Reusable validation logic.
- Consistent API response formats.
- Automated testing.
- API documentation.
- Structured logging.
- Database migrations.

# 24. Architecture Recommendations

The final technology stack has not yet been selected.

The following is a proposed architecture direction, not a finalized implementation decision.

## 24.1 Application layers

### Frontend

Separate user experiences or application areas may be provided for:

- SaaS platform administration.
- Clinic administration.
- Doctor workflows.
- Reception workflows.
- Patient booking.

These may share a common frontend codebase and component system.

### Backend

A modular backend should contain:

- Authentication and authorization.
- Organization and branch management.
- Patient management.
- Appointment management.
- Consultation management.
- Billing and payments.
- Documents.
- Notifications.
- Attendance.
- Subscription management.
- Reporting.

### Database

A relational database should be used for transactional clinic data.

PostgreSQL or MySQL may be evaluated during technical design.

### Object storage

Use private object storage for medical documents.

### Background processing

Use a queue-based worker system for:

- Notifications.
- Appointment reminders.
- Report generation.
- Document processing.
- Payment reconciliation.
- Attendance synchronization.
- Subscription notifications.

### External integrations

The architecture should support adapters for:

- Payment gateways.
- WhatsApp providers.
- SMS providers.
- Email providers.
- Biometric and NFC hardware.
- Object storage.

## 24.2 Architectural principles

- Modular monolith is a suitable starting point.
- Avoid premature microservice complexity.
- Keep module boundaries clear.
- Centralize tenant resolution and authorization.
- Use transactional database operations for critical workflows.
- Use asynchronous jobs for slow external operations.
- Make payment and attendance event handling idempotent.
- Preserve audit history for sensitive operations.
- Keep external integrations replaceable.

# 25. MVP Scope

The first production-ready version should focus on essential clinic operations.

## Included in MVP

1. Multi-tenant organization management.
2. Multi-branch management.
3. User authentication and hybrid RBAC.
4. Doctor and staff profiles.
5. Centralized patient registration.
6. Controlled cross-branch patient access.
7. Internal appointment booking.
8. Public online appointment booking.
9. Flexible scheduling.
10. Walk-in support.
11. Appointment check-in.
12. Consultation and medical record management.
13. Specialty-based consultation templates.
14. Prescription management.
15. Advanced invoice management.
16. Offline payment recording.
17. One online payment gateway integration.
18. Medical document management.
19. WhatsApp, SMS and email notification framework.
20. Role-specific dashboards.
21. Staff attendance.
22. Staff leave management.
23. Initial software-based attendance.
24. Attendance integration framework.
25. SaaS plans and subscriptions.
26. Subscription entitlement enforcement.
27. Audit logging and operational monitoring.

## Explicitly excluded from MVP

- Dedicated patient queue management.
- Pharmacy inventory and dispensing.
- Full patient dashboard.
- Patient document uploads.
- Payroll and advanced HRMS.
- Advanced shift rostering.
- Video consultations.
- Patient-doctor messaging.
- AI medical interpretation.
- OCR-based medical report processing.
- Advanced DICOM viewer.
- Customizable dashboard builder.
- Multiple payment gateway integrations unless required by the launch strategy.
- Full accounting and expense management.

# 26. Future Development Phases

## Phase 2 — Advanced Clinic Operations

- Pharmacy and inventory.
- Patient portal.
- Patient document uploads.
- QR and PIN attendance kiosks.
- Specific biometric/NFC device integrations.
- Dedicated queue management.
- Advanced operational analytics.
- Customizable dashboards.

## Phase 3 — Enterprise and Integrations

- Advanced HRMS.
- Payroll integration.
- Advanced shift management.
- Multi-gateway payment support.
- Advanced reporting.
- Lab and diagnostic integrations.
- Advanced document workflows.
- Enterprise-specific configurations.

## Phase 4 — Intelligent Features

Potential future capabilities:

- AI-assisted document summarization.
- OCR for medical reports.
- Administrative workflow automation.
- Intelligent appointment scheduling.
- Operational forecasting.

Any AI functionality involving clinical information must be designed with appropriate clinical oversight, privacy safeguards and clear limitations.

# 27. Acceptance Criteria

The following are high-level release acceptance criteria.

## Tenant and access control

- An organization cannot access another organization's operational records.
- Branch restrictions are enforced by backend APIs.
- Custom roles can be created and assigned.
- Unauthorized actions are rejected.
- Permission changes are auditable.

## Patient management

- A patient can be registered within an organization.
- The same patient can be accessed from authorized branches.
- Duplicate records are not automatically merged using unverified identifiers.
- Clinical access follows configured permissions.

## Appointment management

- Receptionists can create appointments.
- Patients can book through the public interface.
- The backend prevents prohibited scheduling conflicts.
- Walk-in patients can be registered.
- Check-in and appointment status changes are recorded.
- Appointment and consultation records remain distinct.

## Clinical management

- Doctors can record structured and free-text consultation information.
- Prescriptions can be created.
- Consultations can be saved as drafts.
- Finalized consultations cannot be silently overwritten.
- Amendments retain audit history.

## Billing and payments

- Invoices can be generated.
- Multiple payments can be recorded against one invoice.
- Partial payments update outstanding balances correctly.
- Online gateway payments are verified by the backend.
- Repeated gateway events do not create duplicate transactions.
- Refunds require appropriate authorization.

## Documents

- Authorized users can upload and retrieve documents.
- Unauthorized users cannot access protected files.
- Documents can be categorized and associated with patients.
- Document access and sensitive activity are logged.

## Notifications

- Supported notification workflows can generate messages.
- Delivery status is tracked.
- Failed jobs can be retried.
- Provider failures do not block appointment creation.

## Attendance

- Staff can check in and out through the initial supported method.
- Attendance events are associated with the correct staff and branch.
- Duplicate events are handled safely.
- Authorized corrections are audited.
- Leave approvals are recorded.

## SaaS subscriptions

- An organization can be assigned a plan.
- Subscription entitlements are enforced by the backend.
- Plan limits prevent unauthorized resource creation.
- Clinic billing remains separate from SaaS billing.

# 28. Risks and Mitigation

| Risk | Mitigation |
|---|---|
| Cross-tenant data exposure | Central tenant isolation and automated authorization tests |
| Incorrect patient merging | Verified identity workflows and manual merge approval |
| Double booking | Transaction-safe availability validation |
| Payment duplication | Idempotency and verified gateway webhooks |
| Unauthorized medical document access | Private storage and short-lived signed links |
| Notification provider downtime | Background queues and retry policies |
| Hardware incompatibility | Provider-specific device adapters |
| Biometric privacy concerns | Minimize biometric data collection and conduct privacy review |
| Subscription disputes | Clear entitlement and expiry policies |
| Clinical record modification | Finalization, amendment history and audit logs |
| Scope expansion | Strict MVP and future-phase boundaries |

# 29. Open Decisions Before Technical Implementation

The following items need confirmation or technical planning.

| Area | Pending decision |
|---|---|
| Subscription expiry | Choose immediate restriction, grace period, read-only, or grace period followed by read-only |
| Pricing | Final plan prices and billing amounts |
| Plan limits | Included doctors, branches and staff |
| Subscription payment | Gateway and renewal implementation |
| Payment gateway | Initial provider selection |
| Attendance hardware | Initial vendors and integration protocols |
| Appointment policy | Online booking payment and confirmation rules |
| Notification providers | WhatsApp, SMS and email vendors |
| Clinical templates | Initial specialty templates |
| Document storage | Object-storage provider and retention policies |
| Technology stack | Frontend, backend, database and deployment architecture |
| Hosting | Infrastructure, backup and disaster recovery strategy |
| Compliance | Applicable privacy and healthcare legal review |

# 30. Final Product Definition

ClinicOS is a multi-tenant clinic management platform with multi-branch support, controlled patient-record sharing, flexible appointment scheduling, clinical documentation, prescriptions, advanced billing, online and offline payments, medical document management, multi-channel notifications, staff attendance and leave management, role-specific dashboards, and organization-level SaaS subscriptions.

The first release prioritizes the essential operational needs of independent clinics and clinic chains.

The architecture should remain modular and extensible so that pharmacy management, patient self-service, queue management, advanced HRMS and enterprise integrations can be introduced without rebuilding the core platform.

**Product principle:** Build a reliable clinic operating system first. Expand into a broader healthcare operations platform in subsequent phases.