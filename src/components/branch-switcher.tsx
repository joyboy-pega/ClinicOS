"use client";

import { useRouter } from "next/navigation";

export function BranchSwitcher({
  branches,
  selectedBranchId,
  section,
}: {
  branches: { id: string; name: string }[];
  selectedBranchId: string;
  section: string;
}) {
  const router = useRouter();

  if (branches.length <= 1) {
    return (
      <span className="branch-picker">
        <span aria-hidden="true">⌖</span>
        {branches[0]?.name ?? "Select a branch"}
      </span>
    );
  }

  return (
    <label className="branch-picker" aria-label="Active branch">
      <span aria-hidden="true">⌖</span>
      <select
        value={selectedBranchId}
        onChange={(event) => {
          const nextBranchId = event.target.value;
          router.push(
            `/dashboard?section=${encodeURIComponent(section)}&branchId=${encodeURIComponent(nextBranchId)}`,
          );
        }}
        style={{
          border: 0,
          background: "transparent",
          color: "inherit",
          fontWeight: 600,
          cursor: "pointer",
          outline: "none",
        }}
      >
        {branches.map((branch) => (
          <option key={branch.id} value={branch.id}>
            {branch.name}
          </option>
        ))}
      </select>
    </label>
  );
}
