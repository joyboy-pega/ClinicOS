import { PrismaClient } from "@prisma/client";
import { DEFAULT_CONSULTATION_TEMPLATES } from "../src/modules/consultations/templates";

if (process.env.NODE_ENV === "production" && process.env.ALLOW_PROD_SEED !== "true") {
  throw new Error("Refusing to run seed script in production without ALLOW_PROD_SEED=true.");
}

const prisma = new PrismaClient();

async function main() {
  const plans = [
    {
      name: "Starter",
      monthlyPrice: 999,
      annualPrice: 9990,
      maxBranches: 1,
      maxDoctors: 3,
      maxStaff: 10,
      features: ["CLINIC_CORE"],
    },
    {
      name: "Professional",
      monthlyPrice: 2499,
      annualPrice: 24990,
      maxBranches: 5,
      maxDoctors: 15,
      maxStaff: 50,
      features: ["CLINIC_CORE", "PUBLIC_BOOKING", "REPORTS"],
    },
    {
      name: "Enterprise",
      monthlyPrice: 5999,
      annualPrice: 59990,
      maxBranches: 25,
      maxDoctors: 100,
      maxStaff: 300,
      features: ["CLINIC_CORE", "PUBLIC_BOOKING", "REPORTS", "ATTENDANCE_DEVICES"],
    },
  ];

  for (const plan of plans) {
    await prisma.subscriptionPlan.upsert({
      where: { name: plan.name },
      update: {},
      create: plan,
    });
  }

  const proPlan = await prisma.subscriptionPlan.findUniqueOrThrow({ where: { name: "Professional" } });
  const org = await prisma.organization.upsert({
    where: { slug: "clinicos-sample-clinic" },
    update: {},
    create: {
      name: "ClinicOS Sample Clinic",
      slug: "clinicos-sample-clinic",
      patientSequence: 1,
    },
  });

  await prisma.organizationSubscription.upsert({
    where: { organizationId: org.id },
    update: {},
    create: {
      organizationId: org.id,
      planId: proPlan.id,
      status: "TRIAL",
      billingCycle: "MONTHLY",
      endsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      graceEndsAt: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000),
    },
  });

  const mainBranch = await prisma.branch.upsert({
    where: { organizationId_name: { organizationId: org.id, name: "Indiranagar" } },
    update: {},
    create: { organizationId: org.id, name: "Indiranagar", timezone: "Asia/Kolkata" },
  });

  await prisma.branch.upsert({
    where: { organizationId_name: { organizationId: org.id, name: "Koramangala" } },
    update: {},
    create: { organizationId: org.id, name: "Koramangala", timezone: "Asia/Kolkata" },
  });

  for (const template of DEFAULT_CONSULTATION_TEMPLATES) {
    await prisma.consultationTemplate.upsert({
      where: { organizationId_name: { organizationId: org.id, name: template.name } },
      update: {},
      create: {
        organizationId: org.id,
        specialty: template.specialty,
        name: template.name,
        fields: template.fields,
      },
    });
  }

  const existingDoctor = await prisma.doctorProfile.findFirst({
    where: { organizationId: org.id, name: "Dr. Ananya Rao" },
  });
  if (!existingDoctor) {
    const doctor = await prisma.doctorProfile.create({
      data: {
        organizationId: org.id,
        branchId: mainBranch.id,
        name: "Dr. Ananya Rao",
        specialization: "General Medicine",
      },
    });
    await prisma.availability.createMany({
      data: [1, 2, 3, 4, 5].map((weekday) => ({
        doctorId: doctor.id,
        branchId: mainBranch.id,
        weekday,
        startsAt: "09:00",
        endsAt: "17:00",
      })),
    });
  }

  await prisma.patient.upsert({
    where: { organizationId_patientNumber: { organizationId: org.id, patientNumber: "PT-00001" } },
    update: {},
    create: {
      organizationId: org.id,
      patientNumber: "PT-00001",
      fullName: "Rohan Sharma",
      mobile: "+919876543210",
      email: "rohan.sample@example.com",
      allowSmsNotifications: true,
      allowEmailNotifications: true,
      notificationConsentAt: new Date(),
      branchAccess: { create: { branchId: mainBranch.id } },
    },
  });

  console.info("Seed completed for ClinicOS Sample Clinic (/book/clinicos-sample-clinic).");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
