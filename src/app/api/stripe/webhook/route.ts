import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { grantFromSession, stripe, syncSubscription } from "@/lib/billing";
import { createAdminClient } from "@/lib/supabase/admin";
import { captureServerEvent } from "@/lib/posthog-server";
import { serverLog } from "@/lib/posthog-logs";

// Stripe tells us about payments here. Every event's signature is checked
// against the webhook secret before anything is read.
export async function POST(request: NextRequest) {
  // Live events, plus test-mode events from the owner's customer view when
  // STRIPE_TEST_WEBHOOK_SECRET is set. Test purchases are stored as livemode false.
  const secrets = [process.env.STRIPE_WEBHOOK_SECRET, process.env.STRIPE_TEST_WEBHOOK_SECRET].filter((x): x is string => Boolean(x));
  const signature = request.headers.get("stripe-signature");
  if (!secrets.length || !signature) return NextResponse.json({ error: "not configured" }, { status: 400 });

  const body = await request.text();
  let event: Stripe.Event | null = null;
  for (const secret of secrets) {
    try {
      event = stripe().webhooks.constructEvent(body, signature, secret);
      break;
    } catch {
      // Try the next secret.
    }
  }
  if (!event) {
    serverLog("warn", "Stripe webhook rejected: invalid signature", { route: "/api/stripe/webhook" });
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }
  serverLog("info", "Stripe webhook received", { route: "/api/stripe/webhook", stripe_event_type: event.type, livemode: event.livemode });

  const admin = createAdminClient();
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
    {
      const session = event.data.object;
      await grantFromSession(admin, session);
      const paid = session.mode === "payment" ? session.payment_status === "paid" : true;
      if (session.metadata?.user_id && session.metadata?.repo && session.status === "complete" && paid) {
        await captureServerEvent(session.metadata.user_id, "monitoring_purchased", {
          plan: session.metadata.plan,
          mode: session.mode,
          amount: session.amount_total != null ? session.amount_total / 100 : undefined,
          currency: session.currency,
          livemode: session.livemode,
        });
      }
      break;
    }
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await syncSubscription(admin, event.data.object);
      if (event.type === "customer.subscription.deleted") {
        const { data: owner } = await admin
          .from("entitlements")
          .select("user_id")
          .eq("stripe_subscription_id", event.data.object.id)
          .limit(1)
          .maybeSingle();
        if (owner?.user_id) await captureServerEvent(owner.user_id as string, "monitoring_subscription_cancelled");
      }
      break;
  }
  return NextResponse.json({ received: true });
}
