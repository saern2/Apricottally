import { Legal, legalMeta } from "../legal-text";

export const metadata = legalMeta("privacy");
export default function Page() {
  return <Legal slug="privacy" />;
}
