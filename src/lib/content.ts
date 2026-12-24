/** One description per kind of content. The admin lists, forms and checks are all built from this. */
export type Row = Record<string, unknown> & { id: string; status: Status; updated_at: string };
export type Status = "draft" | "published" | "hidden";

export type Field = {
  name: string;
  label: string;
  type: "text" | "textarea" | "select" | "checkbox" | "date" | "money" | "image" | "pdf" | "proof";
  required?: boolean;
  max?: number;
  rows?: number;
  hint?: string;
  options?: Record<string, string>;
};

export type ContentType = {
  table: string;
  title: string;
  one: string;
  about: string;
  nameField: string;
  detail: (row: Row) => string;
  ownerOnly?: boolean;
  fields: Field[];
};

const image = (name: string, label: string, hint?: string): Field => ({ name, label, type: "image", hint });

export const services: Record<string, string> = {
  health_check: "Trust account health check",
  monthly: "Monthly bookkeeping",
  reconciliation: "Reconciliation only",
  back_books: "Back-books Rescue",
  extra_account: "Extra account",
};

export const contentTypes: Record<string, ContentType> = {
  team: {
    table: "team_members",
    title: "Team",
    one: "team member",
    about: "People shown on the site. With nobody published, the team section disappears.",
    nameField: "name",
    detail: (r) => String(r.job_title ?? "") + (r.is_reviewer ? ", reviewer" : ""),
    fields: [
      { name: "name", label: "Name", type: "text", required: true, max: 100 },
      { name: "job_title", label: "Role", type: "text", required: true, max: 120, hint: "For example: Senior bookkeeper" },
      { name: "credentials", label: "Credentials", type: "text", max: 200, hint: "Only list credentials this person holds today." },
      { name: "bio", label: "Short bio", type: "textarea", max: 1200, rows: 4 },
      { name: "is_reviewer", label: "This person reviews other people’s work", type: "checkbox" },
      image("photo_id", "Photo"),
    ],
  },
  testimonials: {
    table: "testimonials",
    title: "Testimonials",
    one: "testimonial",
    about: "Client quotes. A quote can’t be published until the client’s written permission is recorded.",
    nameField: "client_name",
    detail: (r) => [r.company, r.permission_received ? "permission received" : "no permission yet"].filter(Boolean).join(", "),
    fields: [
      { name: "quote", label: "Quote", type: "textarea", required: true, max: 1000, rows: 4, hint: "Use the client’s exact words." },
      { name: "client_name", label: "Client name", type: "text", required: true, max: 100 },
      { name: "client_role", label: "Client’s role", type: "text", max: 120 },
      { name: "company", label: "Company", type: "text", max: 120 },
      image("photo_id", "Client photo"),
      { name: "permission_received", label: "We have this client’s written permission", type: "checkbox" },
      { name: "permission_date", label: "Date permission was given", type: "date" },
      { name: "permission_file", label: "Proof of permission", type: "proof", hint: "Email screenshot or PDF, up to 4 MB. Only your team can open it." },
    ],
  },
  projects: {
    table: "projects",
    title: "Projects",
    one: "project",
    about: "Work you can show. Samples always carry a “Sample” label.",
    nameField: "title",
    detail: (r) => [r.is_sample ? "Sample" : "Client work", r.client_type].filter(Boolean).join(", "),
    fields: [
      { name: "title", label: "Title", type: "text", required: true, max: 160 },
      { name: "client_type", label: "Type of client", type: "text", max: 160, hint: "For example: 180-door residential manager" },
      { name: "is_sample", label: "This is a sample with invented figures", type: "checkbox" },
      { name: "problem", label: "The problem", type: "textarea", max: 2000, rows: 3 },
      { name: "work_done", label: "What we did", type: "textarea", max: 2000, rows: 3 },
      { name: "result", label: "The result", type: "textarea", max: 2000, rows: 3 },
      image("image_id", "Main image"),
      image("image2_id", "Second image"),
      image("image3_id", "Third image"),
      { name: "permission_received", label: "We have this client’s written permission", type: "checkbox", hint: "Not needed for samples." },
      { name: "permission_date", label: "Date permission was given", type: "date" },
    ],
  },
  pricing: {
    table: "pricing_items",
    title: "Pricing",
    one: "price",
    about: "Every price on the site comes from here. A price stays off the site until an owner approves it.",
    nameField: "name",
    ownerOnly: true,
    detail: (r) => priceText(r) + (r.approved ? ", approved" : ", not approved"),
    fields: [
      { name: "service", label: "Service", type: "select", required: true, options: services },
      { name: "name", label: "Name on the site", type: "text", required: true, max: 120 },
      { name: "price_from", label: "Price from ($)", type: "money" },
      { name: "price_to", label: "Price to ($)", type: "money", hint: "Leave empty if there’s no upper price." },
      { name: "minimum", label: "Monthly minimum ($)", type: "money" },
      { name: "unit", label: "Unit", type: "text", max: 60, hint: "For example: a door each month" },
      { name: "note", label: "Note", type: "text", max: 400 },
      { name: "approved", label: "The team has approved these exact figures", type: "checkbox" },
    ],
  },
  questions: {
    table: "faqs",
    title: "Questions",
    one: "question",
    about: "Questions and answers shown on the site.",
    nameField: "question",
    detail: (r) => pages[String(r.page)] ?? "",
    fields: [
      { name: "question", label: "Question", type: "text", required: true, max: 200 },
      { name: "answer", label: "Answer", type: "textarea", required: true, max: 2000, rows: 5 },
      {
        name: "page", label: "Page", type: "select", required: true,
        options: {
          home: "Home", bookkeeping: "Property Management Bookkeeping", rescue: "Back-books Rescue",
          pricing: "Pricing", "how-it-works": "How It Works", security: "Security",
        },
      },
    ],
  },
  resources: {
    table: "resources",
    title: "Resources",
    one: "resource",
    about: "Articles and downloads. Each needs an article, a PDF, or both.",
    nameField: "title",
    detail: (r) => (r.file_path ? `PDF, ${r.downloads} downloads` : "Article"),
    fields: [
      { name: "title", label: "Title", type: "text", required: true, max: 160 },
      { name: "slug", label: "Web address", type: "text", max: 100, hint: "Leave empty to make it from the title." },
      {
        name: "topic", label: "Topic", type: "select", required: true,
        options: { "trust-accounts": "Trust accounts", "month-end": "Month-end", "back-books": "Back-books", "1099": "1099s", software: "Software" },
      },
      { name: "summary", label: "Summary", type: "textarea", required: true, max: 300, rows: 2 },
      { name: "body", label: "Article", type: "textarea", max: 40000, rows: 14, hint: "Leave a blank line between paragraphs. Start a line with ## for a heading." },
      { name: "file_path", label: "PDF download", type: "pdf", hint: "Up to 4 MB." },
    ],
  },
};

const pages = contentTypes.questions.fields[2].options!;

export const money = (n: unknown) =>
  "$" + Number(n).toLocaleString("en-US", { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 });

export function priceText(r: Record<string, unknown>) {
  if (r.price_from == null) return "No price yet";
  const range = r.price_to != null && Number(r.price_to) !== Number(r.price_from) ? `${money(r.price_from)} to ${money(r.price_to)}` : `from ${money(r.price_from)}`;
  return [range, r.unit].filter(Boolean).join(" ") + (r.minimum != null ? `, ${money(r.minimum)} minimum` : "");
}

export const statusNames: Record<Status, string> = { draft: "Draft", published: "Published", hidden: "Hidden" };

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100).replace(/-$/, "");
