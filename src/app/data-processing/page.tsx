import type { Metadata } from "next";
import Link from "next/link";
import { H2, LegalPage, List } from "@/components/legal-page";
import { BUSINESS } from "@/lib/business";

export const metadata: Metadata = {
  title: "Data processing agreement | BreachFlag",
  description: "How BreachFlag handles personal data in the code and sites you scan when you use it for a business.",
  alternates: { canonical: "https://breachflag.com/data-processing" },
};

// Data processing terms (UK GDPR Article 28) for business customers. Part of
// the Terms. Keep in step with the privacy notice: same providers, same
// retention, same safeguards.
export default function DataProcessingPage() {
  return (
    <LegalPage title="Data processing agreement">
      <p>
        This agreement applies when you use BreachFlag for a business and the code, live site or connections you give us
        contain personal data, such as your users&apos; names or email addresses in test data, logs or pages. For that
        data you are the controller and {BUSINESS.tradingName} is your processor. It forms part of our{" "}
        <Link href="/terms">Terms of use</Link> and meets the requirements of Article 28 of the UK GDPR.
      </p>

      <H2>What we process and why</H2>
      <List>
        <li>
          <strong>Subject matter:</strong> automated compliance and security checks on the repositories, live site and
          read-only connections you choose to share, and the reports, alerts and fix prompts that come from them.
        </li>
        <li>
          <strong>Duration:</strong> for as long as you use BreachFlag, until your account or the relevant results are
          deleted.
        </li>
        <li>
          <strong>Personal data:</strong> whatever happens to be in the code, pages or settings you share, which can
          include names, email addresses, phone numbers and similar details. We don&apos;t ask for personal data and our
          checks don&apos;t look for it on purpose.
        </li>
        <li>
          <strong>Whose data:</strong> your staff, your users and anyone else whose details appear in what you share.
        </li>
      </List>

      <H2>What we promise</H2>
      <List>
        <li>We only process this data to provide BreachFlag as described in the Terms, which are your instructions to us. We tell you if we think an instruction breaks data protection law.</li>
        <li>Anyone who handles it for us is bound to keep it confidential.</li>
        <li>
          We keep it secure: read-only access to the repositories you choose, a temporary copy of your code for each scan
          that&apos;s deleted as soon as the scan finishes, secrets cut down to their first few characters in results,
          encryption in transit, and encrypted read-only keys for connections.
        </li>
        <li>
          We use the providers listed in our <Link href="/privacy">privacy notice</Link> as sub-processors, each under
          data processing terms at least as protective as this agreement. Before we add a provider that will handle your code or
          scan results, we update that list. If you object, you can cancel.
        </li>
        <li>
          Where data leaves the UK, we rely on the safeguards UK law allows, such as the UK International Data Transfer
          Addendum or the UK Extension to the EU-US Data Privacy Framework.
        </li>
        <li>We help you answer requests from people using their data protection rights, and with impact assessments, as far as we reasonably can.</li>
        <li>We tell you without undue delay if we become aware of a personal data breach affecting this data, with the details we have.</li>
        <li>When you delete your account or results, we delete the data, except anything the law says we must keep.</li>
        <li>We give you the information you reasonably need to show we meet this agreement, and answer reasonable questions about it.</li>
      </List>

      <H2>Contact</H2>
      <p>
        {BUSINESS.tradingName} is a trading name of {BUSINESS.owner}, {BUSINESS.status}. Questions about this
        agreement, or a signed copy for your records: contact us{BUSINESS.email ? ` by email to ${BUSINESS.email} or` : ""} by
        post to {BUSINESS.address}.
      </p>
    </LegalPage>
  );
}
