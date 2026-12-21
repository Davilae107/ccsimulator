import { submitAgentTurn } from "@/lib/calls/engine";
import { AppError } from "@/lib/errors";
import { getCurrentUser } from "@/lib/session";
import { agentMessageSchema, idSchema } from "@/lib/validation";

export const maxDuration = 60;

/**
 * Sends one agent message and streams the customer's reply as plain text (RF-10).
 * Body: { content, inputMode?: "text" | "voice" }. Spoken turns arrive already
 * transcribed by the browser, so voice adds no server work and no AI cost.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/calls/[id]/messages">) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Please log in again." }, { status: 401 });
  if (user.mustChangePassword) return Response.json({ error: "Change your password first." }, { status: 403 });

  const { id } = await ctx.params;
  const callId = idSchema.safeParse(id);
  const body = agentMessageSchema.safeParse(await request.json().catch(() => null));
  if (!callId.success || !body.success) {
    return Response.json(
      { error: body.success ? "Invalid call." : (body.error.issues[0]?.message ?? "Invalid message.") },
      { status: 400 },
    );
  }

  try {
    const turn = await submitAgentTurn({
      callId: callId.data,
      userId: user.id,
      content: body.data.content,
      inputMode: body.data.inputMode,
    });
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const chunk of turn.textStream) controller.enqueue(encoder.encode(chunk));
        } catch (error) {
          console.error("Customer stream failed", error);
        } finally {
          controller.close();
        }
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Agent-Message-Seq": String(turn.agentMessage.seq),
      },
    });
  } catch (error) {
    if (error instanceof AppError) {
      return Response.json({ error: error.message, code: error.code }, { status: error.status });
    }
    console.error(error);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
