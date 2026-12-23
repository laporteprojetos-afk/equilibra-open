import Anthropic from "@anthropic-ai/sdk";
import { NoUsableOutputError } from "./ai/structured.ts";
import { extractServiceRequest } from "./service-request.ts";

const message = process.argv.slice(2).join(" ").trim();

if (message === "") {
  console.error('Uso: npm run extract -- "mensagem do cliente"');
  process.exitCode = 1;
} else {
  try {
    const request = await extractServiceRequest(new Anthropic(), message);
    console.log(JSON.stringify(request, null, 2));
  } catch (error) {
    console.error(describe(error));
    process.exitCode = 1;
  }
}

function describe(error: unknown): string {
  if (error instanceof NoUsableOutputError) return error.message;
  if (error instanceof Anthropic.AuthenticationError) return "Credencial da API inválida.";
  if (error instanceof Anthropic.RateLimitError) return "Limite de uso atingido. Tente mais tarde.";
  if (error instanceof Anthropic.APIConnectionError) return "Falha de conexão com a API.";
  if (error instanceof Anthropic.APIError) return `Erro da API (${error.status}): ${error.message}`;
  return error instanceof Error ? error.message : String(error);
}
