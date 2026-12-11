# Tabuada Clara

Aplicação web de estudo e prática da tabuada (React + TypeScript + Vite + Tailwind CSS).

## Como rodar

Requisito: Node.js 22 ou superior.

```bash
npm install      # instala as dependências (só na primeira vez)
npm run dev      # abre o app em modo de desenvolvimento
npm test         # roda os testes da lógica
npm run build    # gera a versão de produção na pasta dist
```

## Estrutura

- `src/domain/` — regras de negócio em TypeScript puro (geração das questões, correção, pontuação), sem React. Testes em `domain.test.ts`.
- `src/pages/` — telas (início, estudo, prática, questões, resultados).
- `src/components/` — peças reutilizáveis (ícones, cabeçalho, caixa de confirmação).

## Publicar no GitHub Pages

Defina o nome do repositório antes do build, por exemplo para um repositório chamado `tabuada`:

```bash
VITE_BASE=/tabuada/ npm run build
```

No Windows (PowerShell): `$env:VITE_BASE="/tabuada/"; npm run build`
