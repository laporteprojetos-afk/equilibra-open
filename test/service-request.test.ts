import assert from "node:assert/strict";
import { test } from "node:test";
import Anthropic from "@anthropic-ai/sdk";
import { NoUsableOutputError } from "../src/ai/structured.ts";
import { extractServiceRequest } from "../src/service-request.ts";

const RECEIVED_AT = new Date(2026, 11, 23, 22, 30);

const REQUEST = {
  customerName: "Ana",
  contact: null,
  service: "Conserto de torneira",
  address: null,
  requestedDate: "2026-12-24",
  requestedTime: "de manhã",
  urgent: false,
  summary: "Ana pede o conserto de uma torneira.",
};

/** Cliente real do SDK com a rede substituída por uma resposta fixa. */
function fakeClient(stopReason: string, texts: string[]) {
  const bodies: any[] = [];
  const client = new Anthropic({
    apiKey: "test",
    maxRetries: 0,
    fetch: async (_url, init) => {
      bodies.push(JSON.parse(String(init?.body)));
      return Response.json({
        id: "msg_test",
        type: "message",
        role: "assistant",
        model: "claude-opus-5-6",
        content: texts.map((text) => ({ type: "text", text })),
        stop_reason: stopReason,
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      });
    },
  });
  return { client, bodies };
}

function rejectsWith(reason: string) {
  return (error: unknown) => error instanceof NoUsableOutputError && error.reason === reason;
}

test("devolve o pedido estruturado", async () => {
  const { client } = fakeClient("end_turn", [JSON.stringify(REQUEST)]);
  assert.deepEqual(await extractServiceRequest(client, "Oi, é a Ana", RECEIVED_AT), REQUEST);
});

test("envia uma requisição compatível com o modelo", async () => {
  const { client, bodies } = fakeClient("end_turn", [JSON.stringify(REQUEST)]);
  await extractServiceRequest(client, "Oi, é a Ana", RECEIVED_AT);

  const body = bodies[0];
  assert.equal(body.model, "claude-opus-5-6");
  assert.equal(body.output_config.effort, "medium");
  assert.equal(body.output_config.format.type, "json_schema");
  assert.equal(body.fallbacks, "default");
  assert.match(body.messages[0].content, /2026-12-23 \(quarta-feira\)/);
  for (const rejected of ["thinking", "temperature", "top_p", "top_k", "tool_choice"]) {
    assert.ok(!(rejected in body), rejected);
  }
});

for (const reason of ["refusal", "max_tokens", "schema_enforcement_failed"]) {
  test(`descarta a resposta quando stop_reason é ${reason}`, async () => {
    const { client } = fakeClient(reason, ['{"customerName":']);
    await assert.rejects(extractServiceRequest(client, "Oi"), rejectsWith(reason));
  });
}

test("rejeita conteúdo ausente ou fora do esquema", async () => {
  for (const texts of [[], ["{"], [JSON.stringify({ ...REQUEST, requestedDate: "amanhã" })]]) {
    const { client } = fakeClient("end_turn", texts);
    await assert.rejects(extractServiceRequest(client, "Oi"), rejectsWith("invalid_output"));
  }
});

test("rejeita mensagem vazia sem chamar a API", async () => {
  const { client, bodies } = fakeClient("end_turn", []);
  await assert.rejects(extractServiceRequest(client, "  "), RangeError);
  assert.equal(bodies.length, 0);
});
