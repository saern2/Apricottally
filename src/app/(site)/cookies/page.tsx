import { Legal, legalMeta } from "../legal-text";

export const metadata = legalMeta("cookies");
export default function Page() {
  return <Legal slug="cookies" />;
}
