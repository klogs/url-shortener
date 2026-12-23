"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useParams } from "next/navigation";
import { listWebhookDeliveries, type WebhookDelivery } from "@/lib/api";
import { BackLink, PageHeader } from "@/components/ui/PageHeader";
import { Card, EmptyState, PageStatus } from "@/components/ui/Card";
import { DataTable } from "@/components/ui/DataTable";
import { Notice } from "@/components/ui/Form";
import { StatusPill, type Tone } from "@/components/ui/StatusPill";

const DELIVERY_TONE: Record<string, Tone> = {
  Pending: "neutral",
  Delivered: "success",
  Failed: "danger",
};

export default function WebhookDeliveriesPage() {
  const { data: session, status } = useSession();
  const params = useParams<{ id: string }>();
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === "loading") return;
    if (!session?.accessToken || !params.id) return;

    listWebhookDeliveries(session.accessToken, params.id)
      .then(setDeliveries)
      .catch((err: unknown) =>
        setError((err as { message?: string }).message ?? "Failed to load deliveries.")
      )
      .finally(() => setLoading(false));
  }, [session, status, params.id]);

  const header = (
    <>
      <BackLink href="/app/webhooks">Back to webhooks</BackLink>
      <PageHeader title="Delivery history" description="Every attempt to deliver this webhook's events." />
    </>
  );

  if (loading || status === "loading") {
    return (
      <>
        {header}
        <PageStatus>Loading…</PageStatus>
      </>
    );
  }

  if (error) {
    return (
      <>
        {header}
        <Notice tone="danger">{error}</Notice>
      </>
    );
  }

  return (
    <>
      {header}

      <Card>
        {deliveries.length === 0 ? (
          <EmptyState className="px-6 py-10">No deliveries yet.</EmptyState>
        ) : (
          <DataTable caption="Webhook deliveries" minWidth={760}>
            <thead>
              <tr>
                <th scope="col">Event</th>
                <th scope="col">Status</th>
                <th scope="col" className="num">HTTP</th>
                <th scope="col" className="num">Attempts</th>
                <th scope="col">Created</th>
                <th scope="col">Delivered</th>
              </tr>
            </thead>
            <tbody>
              {deliveries.map((d) => (
                <tr key={d.id}>
                  <th scope="row" className="font-mono text-[13px]">
                    {d.eventType}
                  </th>
                  <td>
                    <StatusPill tone={DELIVERY_TONE[d.status] ?? "neutral"}>{d.status}</StatusPill>
                  </td>
                  <td className="num text-text-secondary">{d.lastHttpStatus ?? "—"}</td>
                  <td className="num text-text-secondary">{d.attemptCount}</td>
                  <td className="whitespace-nowrap text-text-secondary">
                    {new Date(d.createdAtUtc).toLocaleString()}
                  </td>
                  <td className="whitespace-nowrap text-text-secondary">
                    {d.deliveredAt ? new Date(d.deliveredAt).toLocaleString() : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </Card>
    </>
  );
}
