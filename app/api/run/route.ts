import { NextResponse } from "next/server";
import { TOOL_PRICING, ToolKey } from "@/lib/config";

const DEFAULT_MODEL = process.env.CHAINGPT_MODEL || "general_assistant";

type RunBody = {
  tool?: ToolKey;
  input?: string;
  instruction?: string;
  txHash?: string;
  amount?: string;
  wallet?: string;
};

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as RunBody;
    const { tool, input, instruction, txHash, amount, wallet } = body;

    if (!tool || !(tool in TOOL_PRICING)) {
      return NextResponse.json({ error: "Invalid tool." }, { status: 400 });
    }
    if (!input?.trim()) {
      return NextResponse.json({ error: "Input is required." }, { status: 400 });
    }
    if (!txHash) {
      return NextResponse.json({ error: "Payment transaction hash is required before execution." }, { status: 400 });
    }

    const apiKey = process.env.CHAINGPT_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "CHAINGPT_API_KEY is missing." }, { status: 500 });
    }

    const question = `${instruction || "Help the user with the request."}\n\nUser input:\n${input}\n\nBranding note: respond as Mushee AI. Keep the tone premium, clear, and useful.`;

    const payload = {
      model: DEFAULT_MODEL,
      question,
      chatHistory: "off",
      useCustomContext: true,
      contextInjection: {
        companyName: "Mushee",
        companyDescription: "Mushee is an AI workspace that lets users pay in Polygon USDC before executing premium AI actions.",
        companyRole: "AI payments and productivity platform",
        aiTone: "PRE_SET_TONE",
        selectedTone: "PROFESSIONAL",
      },
    };

    const response = await fetch("https://api.chaingpt.org/chat/stream", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });

    const data = await response.json();
    if (!response.ok || !data?.status) {
      return NextResponse.json(
        { error: data?.message || "ChainGPT request failed.", details: data },
        { status: response.ok ? 500 : response.status }
      );
    }

    const output = data?.data?.bot?.trim?.() || "No result returned.";

    return NextResponse.json({
      ok: true,
      output,
      meta: {
        txHash,
        wallet,
        amount,
        tool,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown server error." },
      { status: 500 }
    );
  }
}
