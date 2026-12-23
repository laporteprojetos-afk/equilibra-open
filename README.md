# equilibra-open

Open-source platform for accessible service business management

## Estado atual

Primeira funcionalidade: transformar a mensagem livre de um cliente em um pedido de atendimento estruturado, com o modelo `claude-opus-5-6`.

## Como usar

Requer Node.js 22.18 ou superior.

```bash
npm install
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
npm run extract -- "Oi, é a Ana. Minha torneira está vazando, podem vir amanhã de manhã?"
```

A chave também pode ficar em um arquivo `.env`; use `.env.example` como modelo.

## Desenvolvimento

```bash
npm run typecheck
npm test            # não acessa a rede nem gera custo
npm run build       # gera dist/
```

- `src/ai/structured.ts`: chamada ao Claude e validação da resposta.
- `src/service-request.ts`: esquema e instruções da extração.
- `src/cli.ts`: uso pelo terminal.

## Privacidade

As mensagens são enviadas à API da Anthropic. O modelo `claude-opus-5-6` exige retenção de dados por 30 dias. Avalie esse ponto antes de processar dados pessoais de clientes.
