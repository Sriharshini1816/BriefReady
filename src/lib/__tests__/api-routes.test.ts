import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as getStatus } from "@/app/api/status/route";
import { POST as postAnalyze } from "@/app/api/analyze/route";
import { POST as postUpdateBrief } from "@/app/api/update-brief/route";
import {
  classifyGeminiError,
  DEFAULT_GEMINI_MODEL,
  redactSensitive,
  stripMatchingQuotes,
} from "@/lib/ai/gemini-client";
import {
  BAKERY_EXAMPLE_INPUT,
  createBakeryDemoProject,
} from "@/lib/ai/demo-data";

const mockGenerateContent = vi.hoisted(() => vi.fn());

vi.mock("@google/genai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@google/genai")>();
  class MockGoogleGenAI {
    models = {
      generateContent: mockGenerateContent,
    };
  }
  return {
    ...actual,
    GoogleGenAI: MockGoogleGenAI,
  };
});

describe("API Route Handlers & Gemini Error Classification", () => {
  const originalKey = process.env.GEMINI_API_KEY;
  const originalModel = process.env.GEMINI_MODEL;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
    if (originalModel === undefined) {
      delete process.env.GEMINI_MODEL;
    } else {
      process.env.GEMINI_MODEL = originalModel;
    }
    mockGenerateContent.mockReset();
    vi.restoreAllMocks();
  });

  it("strips matching quotes and redacts API keys safely", () => {
    expect(stripMatchingQuotes('"my-key-value"')).toBe("my-key-value");
    expect(stripMatchingQuotes("'my-key-value'")).toBe("my-key-value");
    expect(
      redactSensitive(
        "Request failed for key=AQ.Ab8RN6SecretToken1234567890",
        "AQ.Ab8RN6SecretToken1234567890"
      )
    ).not.toContain("SecretToken");
  });

  it("GET /api/status reports geminiConfigured honestly without leaking key", async () => {
    delete process.env.GEMINI_API_KEY;
    const resMissing = await getStatus();
    const jsonMissing = await resMissing.json();
    expect(jsonMissing).toEqual({ geminiConfigured: false, model: null });

    process.env.GEMINI_API_KEY = "test-secret-never-return-me";
    delete process.env.GEMINI_MODEL;
    const resSet = await getStatus();
    const bodyText = await resSet.text();
    expect(bodyText).not.toContain("test-secret-never-return-me");
    const parsed = JSON.parse(bodyText);
    expect(parsed.geminiConfigured).toBe(true);
    expect(parsed.model).toBe(DEFAULT_GEMINI_MODEL);
  });

  it("POST /api/analyze rejects invalid JSON and short messages with 400", async () => {
    const badJsonReq = new Request("http://localhost:3000/api/analyze", {
      method: "POST",
      body: "{not-json",
      headers: { "Content-Type": "application/json" },
    });
    expect((await postAnalyze(badJsonReq)).status).toBe(400);

    const shortReq = new Request("http://localhost:3000/api/analyze", {
      method: "POST",
      body: JSON.stringify({
        projectName: "Test",
        category: "Website",
        originalMessage: "hi",
      }),
      headers: { "Content-Type": "application/json" },
    });
    expect((await postAnalyze(shortReq)).status).toBe(400);
  });

  it("POST /api/analyze returns 503 MISSING_API_KEY when GEMINI_API_KEY is absent", async () => {
    delete process.env.GEMINI_API_KEY;
    const req = new Request("http://localhost:3000/api/analyze", {
      method: "POST",
      body: JSON.stringify(BAKERY_EXAMPLE_INPUT),
      headers: { "Content-Type": "application/json" },
    });
    const res = await postAnalyze(req);
    expect(res.status).toBe(503);
    const data = await res.json();
    expect(data.code).toBe("MISSING_API_KEY");
    expect(data.canUseDemo).toBe(true);
  });

  it("POST /api/analyze succeeds with valid API key and enforces quote verification", async () => {
    process.env.GEMINI_API_KEY = "AIzaSyFakeValidKeyForUnitTest123456";
    process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";

    mockGenerateContent.mockResolvedValueOnce({
      candidates: [{ finishReason: "STOP" }],
      text: JSON.stringify({
        summary:
          "Client requests a bakery website before Diwali with cake ordering and premium styling.",
        requirements: [
          {
            id: "r1",
            title: "Cake ordering capability",
            description: "Users can order cakes.",
            category: "Features",
            sourceQuote: "People should be able to order cakes.",
            proposedStatus: "CONFIRMED",
            explanation: "Verbatim match.",
          },
          {
            id: "r2",
            title: "Hallucinated Stripe payment",
            description: "AI tried to claim Stripe was confirmed.",
            category: "Integrations",
            sourceQuote: "Must support Stripe checkout",
            proposedStatus: "CONFIRMED",
            explanation: "Unsupported quote must downgrade.",
          },
        ],
        missingChecklist: [
          { key: "budget", status: "not_specified", notes: "No budget given." },
        ],
        vagueStatements: [],
        contradictions: [],
        questions: [
          {
            question: "Should customers pay online or at pickup?",
            priority: "High",
            reason: "Needed for checkout scope.",
            relatedRequirementTitle: null,
          },
        ],
        readinessNotes: null,
      }),
    });

    const req = new Request("http://localhost:3000/api/analyze", {
      method: "POST",
      body: JSON.stringify(BAKERY_EXAMPLE_INPUT),
      headers: { "Content-Type": "application/json" },
    });
    const res = await postAnalyze(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.project.dataSource).toBe("ai");
    expect(data.project.modelUsed).toBe("gemini-3.5-flash-lite");
    expect(data.project.requirements[0].status).toBe("CONFIRMED");
    expect(data.project.requirements[1].status).toBe("ASSUMED");
    expect(data.project.requirements[1].verification.downgraded).toBe(true);
    expect(data.warnings.length).toBe(1);
  });

  it("POST /api/analyze maps invalid API key to HTTP 401 INVALID_API_KEY without leaking key", async () => {
    process.env.GEMINI_API_KEY = "AIzaSyBadKeyNeverLeak9999999999";
    mockGenerateContent.mockRejectedValueOnce(
      Object.assign(
        new Error(
          "API_KEY_INVALID: API key not valid for AIzaSyBadKeyNeverLeak9999999999"
        ),
        { status: 400 }
      )
    );

    const req = new Request("http://localhost:3000/api/analyze", {
      method: "POST",
      body: JSON.stringify(BAKERY_EXAMPLE_INPUT),
      headers: { "Content-Type": "application/json" },
    });
    const res = await postAnalyze(req);
    expect(res.status).toBe(401);
    const raw = await res.text();
    expect(raw).not.toContain("AIzaSyBadKeyNeverLeak9999999999");
    expect(JSON.parse(raw).code).toBe("INVALID_API_KEY");
  });

  it("POST /api/analyze maps deprecated model 404 to HTTP 404 MODEL_NOT_FOUND", async () => {
    process.env.GEMINI_API_KEY = "AIzaSyValidKey1234567890";
    process.env.GEMINI_MODEL = "gemini-2.5-flash";
    mockGenerateContent.mockRejectedValueOnce(
      Object.assign(
        new Error(
          "This model models/gemini-2.5-flash is no longer available to new users."
        ),
        { status: 404 }
      )
    );

    const req = new Request("http://localhost:3000/api/analyze", {
      method: "POST",
      body: JSON.stringify(BAKERY_EXAMPLE_INPUT),
      headers: { "Content-Type": "application/json" },
    });
    const res = await postAnalyze(req);
    expect(res.status).toBe(404);
    const data = await res.json();
    expect(data.code).toBe("MODEL_NOT_FOUND");
    expect(data.model).toBe("gemini-2.5-flash");
  });

  it("POST /api/analyze maps rate limit to HTTP 429 RATE_LIMIT without fallback", async () => {
    process.env.GEMINI_API_KEY = "AIzaSyValidKey1234567890";
    mockGenerateContent.mockRejectedValueOnce(
      Object.assign(new Error("RESOURCE_EXHAUSTED: Quota exceeded"), {
        status: 429,
      })
    );

    const req = new Request("http://localhost:3000/api/analyze", {
      method: "POST",
      body: JSON.stringify(BAKERY_EXAMPLE_INPUT),
      headers: { "Content-Type": "application/json" },
    });
    const res = await postAnalyze(req);
    expect(res.status).toBe(429);
    expect((await res.json()).code).toBe("RATE_LIMIT");
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
  });

  it("POST /api/analyze maps malformed JSON and invalid schema to HTTP 502 MALFORMED_AI_RESPONSE", async () => {
    process.env.GEMINI_API_KEY = "AIzaSyValidKey1234567890";

    mockGenerateContent.mockResolvedValueOnce({
      candidates: [{ finishReason: "STOP" }],
      text: "{broken json!!!",
    });
    const badJsonRes = await postAnalyze(
      new Request("http://localhost:3000/api/analyze", {
        method: "POST",
        body: JSON.stringify(BAKERY_EXAMPLE_INPUT),
        headers: { "Content-Type": "application/json" },
      })
    );
    expect(badJsonRes.status).toBe(502);
    expect((await badJsonRes.json()).code).toBe("MALFORMED_AI_RESPONSE");

    mockGenerateContent.mockResolvedValueOnce({
      candidates: [{ finishReason: "STOP" }],
      text: JSON.stringify({ summary: "short", requirements: [] }),
    });
    const badSchemaRes = await postAnalyze(
      new Request("http://localhost:3000/api/analyze", {
        method: "POST",
        body: JSON.stringify(BAKERY_EXAMPLE_INPUT),
        headers: { "Content-Type": "application/json" },
      })
    );
    expect(badSchemaRes.status).toBe(502);
    expect((await badSchemaRes.json()).code).toBe("MALFORMED_AI_RESPONSE");
  });

  it("POST /api/analyze handles transient 503 via fallback model and records the model that succeeded", async () => {
    process.env.GEMINI_API_KEY = "AIzaSyValidKey1234567890";
    process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";

    mockGenerateContent
      .mockRejectedValueOnce(
        Object.assign(new Error("UNAVAILABLE: high demand"), { status: 503 })
      )
      .mockResolvedValueOnce({
        candidates: [{ finishReason: "STOP" }],
        text: JSON.stringify({
          summary:
            "Bakery website project requiring cake ordering before Diwali.",
          requirements: [
            {
              id: "r1",
              title: "Bakery website",
              description: "Build a bakery website.",
              category: "Other",
              sourceQuote: "Need a website for my bakery",
              proposedStatus: "CONFIRMED",
              explanation: "Explicitly stated.",
            },
          ],
          missingChecklist: [],
          vagueStatements: [],
          contradictions: [],
          questions: [],
        }),
      });

    const res = await postAnalyze(
      new Request("http://localhost:3000/api/analyze", {
        method: "POST",
        body: JSON.stringify(BAKERY_EXAMPLE_INPUT),
        headers: { "Content-Type": "application/json" },
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
    expect(data.project.modelUsed).toBe("gemini-3.1-flash-lite");
  });

  it("classifies timeout errors as HTTP 504 TIMEOUT", () => {
    const abortErr = new Error("The operation was aborted.");
    abortErr.name = "AbortError";
    const classified = classifyGeminiError({
      err: abortErr,
      model: "gemini-3.5-flash-lite",
    });
    expect(classified.status).toBe(504);
    expect(classified.code).toBe("TIMEOUT");
    expect(classified.retryable).toBe(true);
  });

  it("POST /api/analyze accepts long client messages (12,000+ chars)", async () => {
    process.env.GEMINI_API_KEY = "AIzaSyValidKey1234567890";
    const longMsg =
      "We need a customer portal with role-based login before Q3. " +
      "Additional background details about our operations and teams. ".repeat(200);
    expect(longMsg.length).toBeGreaterThan(12000);

    mockGenerateContent.mockResolvedValueOnce({
      candidates: [{ finishReason: "STOP" }],
      text: JSON.stringify({
        summary: "Client requests a customer portal with role-based login before Q3.",
        requirements: [
          {
            id: "r1",
            title: "Role-based login portal",
            description: "Build customer portal with RBAC.",
            category: "Features",
            sourceQuote: "customer portal with role-based login before Q3.",
            proposedStatus: "CONFIRMED",
            explanation: "Stated verbatim in opening sentence.",
          },
        ],
        missingChecklist: [],
        vagueStatements: [],
        contradictions: [],
        questions: [],
      }),
    });

    const res = await postAnalyze(
      new Request("http://localhost:3000/api/analyze", {
        method: "POST",
        body: JSON.stringify({
          projectName: "Long Portal Brief",
          clientName: "Enterprise Client",
          category: "Web Application",
          originalMessage: longMsg,
        }),
        headers: { "Content-Type": "application/json" },
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.project.originalMessage).toBe(longMsg.trim());
    expect(data.project.requirements[0].status).toBe("CONFIRMED");
  });

  it("POST /api/update-brief returns 503 MISSING_API_KEY when GEMINI_API_KEY is absent", async () => {
    delete process.env.GEMINI_API_KEY;
    const demo = createBakeryDemoProject();
    const req = new Request("http://localhost:3000/api/update-brief", {
      method: "POST",
      body: JSON.stringify({
        projectName: demo.name,
        clientName: demo.clientName,
        category: demo.category,
        originalMessage: demo.originalMessage,
        messages: demo.messages,
        existingSummary: demo.summary,
        existingRequirements: demo.requirements,
        existingChecklist: demo.missingChecklist,
        existingVagueStatements: demo.vagueStatements,
        existingContradictions: demo.contradictions,
        existingQuestions: demo.questions,
        clientReply: "Online payments via UPI please.",
      }),
      headers: { "Content-Type": "application/json" },
    });
    const res = await postUpdateBrief(req);
    expect(res.status).toBe(503);
    const data = await res.json();
    expect(data.code).toBe("MISSING_API_KEY");
  });
});
