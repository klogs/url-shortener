/** TenantPlan enum values as the API serialises them. */
export const PLANS = [
  { value: 0, label: "Free" },
  { value: 1, label: "Pro" },
  { value: 2, label: "Enterprise" },
] as const;

export function planName(plan: number): string {
  return PLANS.find((p) => p.value === plan)?.label ?? "Free";
}
