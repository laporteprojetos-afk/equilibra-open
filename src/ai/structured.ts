import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

export const MODEL = "claude-opus-5-6";

export type NoOutputReason = Anthropic.Beta.BetaStopReason | "invalid_output" | "unknown";

/** O modelo respondeu, mas sem um resultado utilizável. */
export class NoUsableOutputError extends Error {
  readonly reason: NoOutputReason;

  constructor(reason: NoOutputReason, options?: ErrorOptions) {
    super(`O modelo não retornou um resultado utilizável (${reason}).`, options);
    this.name = "NoUsableOutputError";
    this.reason = reason;
  }
}

export interface StructuredRequest<Schema extends z.ZodType> {
  system: string;
  prompt: string;
  schema: Schema;
  effort?: "low" | "medium" | "high" | "xhigh" | "max";
}

/** Envia um pedido ao Claude e devolve a resposta validada pelo esquema. */
export async function generateStructured<Schema extends z.ZodType>(
  client: Anthropic,
  { system, prompt, schema, effort = "medium" }: StructuredRequest<Schema>,
): Promise<z.infer<Schema>> {
  const format = betaZodOutputFormat(schema);

  // create() em vez de parse(): parse() lança erro em JSON incompleto antes
  // que seja possível consultar stop_reason.
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    system,
    messages: [{ role: "user", content: prompt }],
    output_config: { effort, format },
    // Se os filtros de segurança recusarem o pedido, a API tenta outro modelo.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });

  if (response.stop_reason !== "end_turn") {
    throw new NoUsableOutputError(response.stop_reason ?? "unknown");
  }

  const text = response.content.findLast((block) => block.type === "text")?.text;
  if (text === undefined) throw new NoUsableOutputError("invalid_output");

  try {
    return schema.parse(JSON.parse(text));
  } catch (cause) {
    throw new NoUsableOutputError("invalid_output", { cause });
  }
}
