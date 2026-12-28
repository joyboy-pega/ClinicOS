"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DatePickerInput } from "@/components/ui/date-picker";
import { Input, Select } from "@/components/ui/input";

type BranchInfo = {
  id: string;
  name: string;
  timezone: string;
  doctors: { id: string; name: string; specialization: string | null }[];
};
type ClinicInfo = { name: string; slug: string; branches: BranchInfo[] };
type Slot = { startsAt: string; endsAt: string; label: string };

export function PublicBooking({ slug }: { slug: string }) {
  const [clinic, setClinic] = useState<ClinicInfo | null>(null);
  const [branchId, setBranchId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [date, setDate] = useState(() => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10));
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [mobile, setMobile] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [verified, setVerified] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch(`/api/public/clinics/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Clinic not found.");
        const data = (await res.json()) as { clinic: ClinicInfo };
        setClinic(data.clinic);
        const firstBranch = data.clinic.branches[0];
        if (firstBranch) {
          setBranchId(firstBranch.id);
          setDoctorId(firstBranch.doctors[0]?.id ?? "");
        }
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : "Unable to load clinic."));
  }, [slug]);

  useEffect(() => {
    if (!branchId || !doctorId || !date) return;
    let active = true;
    void fetch(
      `/api/public/clinics/${encodeURIComponent(slug)}/slots?branchId=${encodeURIComponent(branchId)}&doctorId=${encodeURIComponent(doctorId)}&date=${encodeURIComponent(date)}`,
    )
      .then(async (res) => {
        if (!active) return;
        setSelectedSlot(null);
        if (!res.ok) return setSlots([]);
        const data = (await res.json()) as { slots: Slot[] };
        setSlots(data.slots);
      })
      .catch(() => {
        if (active) {
          setSelectedSlot(null);
          setSlots([]);
        }
      });
    return () => {
      active = false;
    };
  }, [branchId, date, doctorId, slug]);

  const branch = clinic?.branches.find((b) => b.id === branchId);

  async function sendOtp() {
    setError("");
    setNotice("");
    const res = await fetch("/api/public/otp/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mobile }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) return setError(data.error ?? "Unable to send code.");
    setOtpSent(true);
    setNotice("Verification code sent to your mobile.");
  }

  async function verifyOtp() {
    setError("");
    setNotice("");
    const res = await fetch("/api/public/otp/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mobile, code: otpCode }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) return setError(data.error ?? "Invalid code.");
    setVerified(true);
    setNotice("Mobile number verified.");
  }

  async function confirmBooking(event: FormEvent) {
    event.preventDefault();
    if (!selectedSlot) return setError("Select an available time slot.");
    setError("");
    setNotice("");
    const res = await fetch(`/api/public/clinics/${encodeURIComponent(slug)}/appointments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        branchId,
        doctorId,
        startsAt: selectedSlot.startsAt,
        endsAt: selectedSlot.endsAt,
        fullName,
        email,
        allowSmsNotifications: true,
        allowEmailNotifications: Boolean(email),
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) return setError(data.error ?? "Booking failed.");
    setSelectedSlot(null);
    setNotice("Appointment booked! Manage your booking using the link below.");
  }

  return (
    <main className="mx-auto max-w-[620px] px-4 py-8">
      <p className="eyebrow">Online appointment booking</p>
      <h1 className="m-0 mb-1 text-xl font-bold tracking-[-0.02em]">
        {clinic?.name ?? "Book an appointment"}
      </h1>
      <p className="mb-4 text-xs text-[#536664]">
        <Link
          href={`/book/${encodeURIComponent(slug)}/manage`}
          className="font-semibold text-[#0b6b64] hover:underline"
        >
          Manage existing bookings →
        </Link>
      </p>
      {error && <Alert variant="danger" role="alert" className="mb-3">{error}</Alert>}
      {notice && <Alert variant="success" role="status" className="mb-3">{notice}</Alert>}
      {!clinic && !error && (
        <Card aria-live="polite" aria-busy="true">
          <CardHeader>
            <div className="h-4 w-48 animate-pulse rounded bg-[#e8efed]" />
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="h-9 animate-pulse rounded-md bg-[#f1f5f4]" />
              <div className="h-9 animate-pulse rounded-md bg-[#f1f5f4]" />
              <div className="h-9 animate-pulse rounded-md bg-[#f1f5f4]" />
            </div>
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-7 w-16 animate-pulse rounded-md bg-[#e8efed]" />
              ))}
            </div>
            <div className="h-9 w-full animate-pulse rounded-md bg-[#e8efed]" />
          </CardContent>
        </Card>
      )}
      {clinic && (
        <Card>
          <CardHeader>
            <CardTitle>Choose branch, doctor, and time</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="field">
                Branch
                <Select
                  value={branchId}
                  onChange={(e) => {
                    const next = clinic.branches.find((b) => b.id === e.target.value);
                    setBranchId(e.target.value);
                    setDoctorId(next?.doctors[0]?.id ?? "");
                  }}
                >
                  {clinic.branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </Select>
              </label>
              <label className="field">
                Doctor
                <Select value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                  {(branch?.doctors ?? []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}{d.specialization ? ` · ${d.specialization}` : ""}
                    </option>
                  ))}
                </Select>
              </label>
              <div className="field">
                <span>Date</span>
                <DatePickerInput
                  value={date}
                  onChange={(next) => {
                    if (next) setDate(next);
                  }}
                  ariaLabel="Appointment date"
                  required
                />
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-[#324946]">Available slots</p>
              <div className="flex flex-wrap gap-1.5">
                {slots.map((slot) => (
                  <Button
                    key={slot.startsAt}
                    type="button"
                    size="xs"
                    variant={selectedSlot?.startsAt === slot.startsAt ? "default" : "outline"}
                    onClick={() => setSelectedSlot(slot)}
                  >
                    {slot.label}
                  </Button>
                ))}
                {!slots.length && (
                  <p className="muted-copy">No available slots for this date.</p>
                )}
              </div>
            </div>
            <div className="border-t border-[#dbe4e1] pt-3">
              {!verified ? (
                <div className="grid gap-2.5">
                  <label className="field">
                    Mobile number
                    <Input
                      type="tel"
                      placeholder="+919876543210"
                      autoComplete="tel"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                    />
                  </label>
                  {!otpSent ? (
                    <Button type="button" onClick={() => void sendOtp()} className="w-full">
                      Send verification code
                    </Button>
                  ) : (
                    <>
                      <label className="field">
                        6-digit code
                        <Input
                          maxLength={6}
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          placeholder="000000"
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                        />
                      </label>
                      <Button type="button" onClick={() => void verifyOtp()} className="w-full">
                        Verify mobile
                      </Button>
                    </>
                  )}
                </div>
              ) : (
                <form className="grid gap-2.5" onSubmit={(e) => void confirmBooking(e)}>
                  <label className="field">
                    <span>
                      Full name
                      <span aria-hidden="true" className="ml-0.5 text-[#cc4438]">*</span>
                    </span>
                    <Input
                      required
                      autoComplete="name"
                      placeholder="Your full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </label>
                  <label className="field">
                    Email (optional)
                    <Input
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </label>
                  <Button type="submit" disabled={!selectedSlot} className="w-full">
                    Confirm appointment
                  </Button>
                </form>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </main>
  );
}
