import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { checkoutCurrency, customerFor, PLANS, stripe, stripePrice, type PlanId } from "@/lib/billing";

// Creates the Stripe Checkout session that starts Monitoring for someone's
// first app. Used by the plan page's button and by /dashboard/checkout, which
// people coming from the free check's results page go to straight after GitHub.
// Returns Stripe's checkout address, or null if Stripe couldn't be reached.
export async function monitoringCheckoutUrl(
  admin: SupabaseClient,
  user: User,
  o: { repo: string; plan: PlanId; base: string; country: string | null; chosenCurrency?: string | null; test: boolean },
): Promise<string | null> {
  const currency = await checkoutCurrency(admin, user.id, o.country, o.chosenCurrency, o.test);
  try {
    const customer = await customerFor(admin, user, o.test);
    const meta = { user_id: user.id, repo: o.repo, plan: o.plan, kind: "bundle" };
    const session = await stripe(o.test).checkout.sessions.create({
      mode: PLANS[o.plan].mode,
      customer,
      client_reference_id: user.id,
      line_items: [{ price: await stripePrice("first", o.plan, currency, o.test), quantity: 1 }],
      metadata: meta,
      subscription_data: { metadata: meta },
      automatic_tax: { enabled: process.env.STRIPE_AUTOMATIC_TAX === "true" },
      ...(process.env.STRIPE_AUTOMATIC_TAX === "true" ? { customer_update: { address: "auto" as const } } : {}),
      consent_collection: { terms_of_service: "required" },
      custom_text: {
        terms_of_service_acceptance: {
          message:
            "I agree to the [Terms](https://breachflag.com/terms) and ask for Monitoring to start straight away. If I cancel within 14 days of first subscribing, I can ask for a full refund of that first payment.",
        },
      },
      success_url: `${o.base}/dashboard/buy/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${o.base}/dashboard/buy?repo=${encodeURIComponent(o.repo)}&cancelled=1`,
    });
    return session.url;
  } catch {
    return null;
  }
}
