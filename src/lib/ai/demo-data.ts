import type { BriefProject } from "@/types/brief";
import { buildVerifiedProjectFromAnalysis } from "@/lib/verification/pipeline";
import type { RawAiAnalysis } from "@/lib/validation/schemas";

export const BAKERY_EXAMPLE_INPUT = {
  projectName: "Diwali Bakery Cake Ordering Website",
  clientName: "Ananya's Artisan Bakery",
  category: "Booking / Ordering Site" as const,
  originalMessage:
    "Need a website for my bakery before Diwali. People should be able to order cakes. Make it look premium.",
};

export const BAKERY_EXAMPLE_REPLY =
  "Customers should pay online via UPI or Razorpay when ordering. For now, only local pickup is needed—no delivery yet. I will send you our logo and cake photos by Friday, and the budget is around ₹35,000. We need Home, Cake Menu, Cart/Checkout, and Contact pages.";

/**
 * Pre-prepared structured sample output matching the hackathon demo scenario.
 * Always passes through the EXACT same deterministic quote verifier as live AI output,
 * and is permanently tagged dataSource: "demo" so it is never confused with real AI output.
 */
const BAKERY_DEMO_RAW_ANALYSIS: RawAiAnalysis = {
  summary:
    "The client wants a bakery website built before Diwali that lets customers order cakes, with a requested 'premium' visual style. Core scope is still incomplete: exact pages, payment method, delivery/pickup logistics, content ownership, budget, and acceptance criteria are not specified.",
  requirements: [
    {
      id: "req-1",
      title: "Build a bakery website",
      description:
        "Create a public-facing website representing the client's bakery business.",
      category: "Other",
      sourceQuote: "Need a website for my bakery",
      proposedStatus: "CONFIRMED",
      explanation:
        "Explicitly requested in the client's opening sentence and verified verbatim.",
    },
    {
      id: "req-2",
      title: "Cake ordering capability",
      description:
        "Website visitors must be able to browse and place orders for cakes.",
      category: "Features",
      sourceQuote: "People should be able to order cakes.",
      proposedStatus: "CONFIRMED",
      explanation:
        "Directly stated as a core user action; exact checkout, customization, and payment details remain unconfirmed.",
    },
    {
      id: "req-3",
      title: "Launch deadline before Diwali",
      description:
        "The website needs to be completed and live prior to the Diwali festival.",
      category: "Deadline",
      sourceQuote: "before Diwali",
      proposedStatus: "CONFIRMED",
      explanation:
        "Target launch window is explicitly cited, though an exact cutoff date, review milestones, and launch year should still be locked in.",
    },
    {
      id: "req-4",
      title: "Premium visual design direction",
      description:
        "Client expects the website appearance to feel 'premium', though no visual references or brand guidelines were supplied.",
      category: "Design",
      sourceQuote: "Make it look premium.",
      proposedStatus: "ASSUMED",
      explanation:
        "The desire for a premium feel is stated, but 'premium' is subjective and unmeasurable. We cannot confirm specific colors, typography, photography, or animation scope without references.",
    },
    {
      id: "req-5",
      title: "Mobile-responsive ordering experience",
      description:
        "Assuming customers will largely order cakes on smartphones, the site would need a mobile-friendly responsive layout.",
      category: "Design",
      sourceQuote: "",
      proposedStatus: "ASSUMED",
      explanation:
        "Reasonable industry assumption for a local bakery ordering site, but the client has not explicitly stated device or browser support priorities.",
    },
    {
      id: "req-6",
      title: "Required page list",
      description:
        "No sitemap or page list (e.g., Home, Menu/Catalog, Product Details, About, Cart/Checkout, Contact, Order Policy) has been defined.",
      category: "Pages",
      sourceQuote: "",
      proposedStatus: "MISSING",
      explanation:
        "Page count directly controls design and development effort and must be agreed before quoting or starting.",
    },
    {
      id: "req-7",
      title: "Online payment requirements",
      description:
        "Unclear whether customers pay online (card/UPI/Stripe/Razorpay), pay at pickup/delivery, or place inquiry-only orders.",
      category: "Integrations",
      sourceQuote: "",
      proposedStatus: "MISSING",
      explanation:
        "Payment gateway integration significantly affects timeline, compliance, merchant account setup, and cost.",
    },
    {
      id: "req-8",
      title: "Delivery or pickup arrangements",
      description:
        "No specification for home delivery zones, delivery fees, scheduled time slots, pickup location, or minimum lead time for cake orders.",
      category: "Features",
      sourceQuote: "",
      proposedStatus: "MISSING",
      explanation:
        "Fulfillment logic shapes the entire ordering workflow, address validation, and notification emails.",
    },
    {
      id: "req-9",
      title: "Images and website content ownership",
      description:
        "Unspecified who will provide cake photography, product descriptions, prices, flavor options, logo, and policy copy.",
      category: "Content",
      sourceQuote: "",
      proposedStatus: "MISSING",
      explanation:
        "Missing client content is one of the most frequent causes of missed festival deadlines.",
    },
    {
      id: "req-10",
      title: "Project budget",
      description:
        "No development budget, currency, or ongoing hosting/domain/payment-fee budget has been shared.",
      category: "Budget",
      sourceQuote: "",
      proposedStatus: "MISSING",
      explanation:
        "Budget determines whether to propose a custom build, a template storefront, or an MVP ordering flow.",
    },
    {
      id: "req-11",
      title: "Definition of done & acceptance criteria",
      description:
        "No agreed launch criteria, testing sign-off process, order notification expectations, or handover deliverables (admin access, training, post-launch fixes).",
      category: "Definition of done",
      sourceQuote: "",
      proposedStatus: "MISSING",
      explanation:
        "Without a shared definition of done, final approval and payment milestones can easily stall.",
    },
    {
      id: "req-12",
      title: "Final handover deliverables",
      description:
        "Unclear whether the client expects source code ownership, CMS/admin dashboard to update prices, domain/hosting setup, or analytics.",
      category: "Deliverables",
      sourceQuote: "",
      proposedStatus: "MISSING",
      explanation:
        "Deliverables must be listed upfront to prevent post-launch scope disputes.",
    },
  ],
  missingChecklist: [
    {
      key: "pages",
      status: "not_specified",
      notes: "No specific pages mentioned in the client message.",
    },
    {
      key: "features",
      status: "needs_clarification",
      notes:
        "Cake ordering is mentioned, but customization, slots, delivery/pickup, and order management are undefined.",
    },
    {
      key: "content",
      status: "not_specified",
      notes: "Ownership of photography, cake menu, pricing, logo, and text is missing.",
    },
    {
      key: "design",
      status: "needs_clarification",
      notes: "Only the vague term 'premium' is given; no references or brand kit.",
    },
    {
      key: "deadline",
      status: "needs_clarification",
      notes: "Targets 'before Diwali' without an exact calendar date or content cutoff.",
    },
    {
      key: "budget",
      status: "not_specified",
      notes: "No budget or hosting/gateway cost expectation mentioned.",
    },
    {
      key: "integrations",
      status: "not_specified",
      notes: "Payment gateway, WhatsApp/email notifications, and maps are unspecified.",
    },
    {
      key: "deliverables",
      status: "not_specified",
      notes: "Admin dashboard, hosting setup, source code, and handover items are undefined.",
    },
    {
      key: "definition_of_done",
      status: "not_specified",
      notes: "No test order sign-off, browser/device checklist, or launch criteria defined.",
    },
  ],
  vagueStatements: [
    {
      term: "premium",
      quote: "Make it look premium.",
      reason:
        "'Premium' is highly subjective. It could mean minimalist editorial design, rich dark luxury styling, bespoke photography, subtle animations, or custom brand typography.",
      suggestedClarification:
        "Could you share 2–3 bakery or food websites that match the 'premium' look you have in mind?",
    },
  ],
  contradictions: [],
  questions: [
    {
      question:
        "Should customers pay online when ordering, or pay at pickup or delivery?",
      priority: "High",
      reason:
        "Determines whether a payment gateway integration, merchant setup, and checkout security scope are required.",
      relatedRequirementTitle: "Online payment requirements",
    },
    {
      question:
        "Will you offer home delivery, store pickup, or both—and do customers need to select a specific date, time slot, or delivery area?",
      priority: "High",
      reason:
        "Directly shapes the ordering form, validation logic, and order fulfillment workflow.",
      relatedRequirementTitle: "Delivery or pickup arrangements",
    },
    {
      question:
        "Which exact pages do you need for launch (for example: Home, Cake Menu, Cake Detail/Order Page, About, Cart/Checkout, Contact)?",
      priority: "High",
      reason:
        "Locks in the sitemap and effort estimate before work begins.",
      relatedRequirementTitle: "Required page list",
    },
    {
      question:
        "What is the exact launch date you need the site live by ahead of Diwali, including time for testing and taking early orders?",
      priority: "High",
      reason:
        "'Before Diwali' leaves ambiguity around buffer days for QA, payment approvals, and pre-orders.",
      relatedRequirementTitle: "Launch deadline before Diwali",
    },
    {
      question:
        "What budget range have you allocated for building the website (and any separate budget for domain, hosting, and payment fees)?",
      priority: "High",
      reason:
        "Ensures the proposed architecture and scope match what is realistic to deliver before the deadline.",
      relatedRequirementTitle: "Project budget",
    },
    {
      question:
        "Will you be providing the cake photos, menu list with prices, logo, and written copy—and when can those be ready?",
      priority: "Medium",
      reason:
        "Content delays are the #1 risk to hitting a fixed holiday launch date.",
      relatedRequirementTitle: "Images and website content ownership",
    },
    {
      question:
        "Can you share 2–3 reference websites whose style matches what you mean by 'premium'?",
      priority: "Medium",
      reason:
        "Replaces subjective wording with concrete visual alignment before design begins.",
      relatedRequirementTitle: "Premium visual design direction",
    },
    {
      question:
        "What will count as 'done' for launch—for instance, completing a live test order, mobile testing, order notifications, and handover of admin access?",
      priority: "Medium",
      reason:
        "Prevents subjective sign-off delays and clarifies final deliverables.",
      relatedRequirementTitle: "Definition of done & acceptance criteria",
    },
    {
      question:
        "Do you need an admin panel to edit cake prices/availability yourself, or will the initial menu stay fixed through Diwali?",
      priority: "Low",
      reason:
        "Helps clarify handover deliverables and whether a CMS/admin interface fits the timeline.",
      relatedRequirementTitle: "Final handover deliverables",
    },
  ],
  readinessNotes:
    "Not ready to start development. Core requirements are confirmed verbatim, but missing pages, payment flow, delivery/pickup logistics, content ownership, budget, and acceptance criteria block quoting and implementation.",
};

export function createBakeryDemoProject(): BriefProject {
  const { project } = buildVerifiedProjectFromAnalysis({
    projectName: BAKERY_EXAMPLE_INPUT.projectName,
    clientName: BAKERY_EXAMPLE_INPUT.clientName,
    category: BAKERY_EXAMPLE_INPUT.category,
    originalMessage: BAKERY_EXAMPLE_INPUT.originalMessage,
    raw: BAKERY_DEMO_RAW_ANALYSIS,
    dataSource: "demo",
    modelUsed: "Built-in Sample (No AI API call)",
  });
  return project;
}
