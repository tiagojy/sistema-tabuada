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

- `src/domain/` — regras de negócio em TypeScript puro, sem React: geração das questões, correção e pontuação (v1).
- `src/domain/v2/` — regras da v2: perfil, Desafio com cronômetro, recordes, domínio por tabuada, conquistas, histórico, migrações, backup e armazenamento (`StorageRepository`). Cada parte tem testes automatizados.
- `src/state/` — `useAppStore`: guarda os dados do app e os salva no navegador a cada alteração.
- `src/pages/` — telas (início, estudo, prática, questões, resultados, desafio, criar perfil e Meu progresso).
- `src/components/` — peças reutilizáveis (ícones, cabeçalho, avatar, diálogos, avisos).

## Dados e privacidade (v2)

Tudo fica no navegador, na chave `tabuada:v2` do `localStorage`. Nada é enviado a servidores. A aba **Dados**, em Meu progresso, exporta e importa um backup em JSON.

O acesso ao armazenamento passa pela interface `StorageRepository` (`src/domain/v2/storage.ts`), o que permite trocar o `localStorage` por uma API no futuro.

## Layout responsivo

A interface se adapta a celulares (a partir de 320 px), tablets e computadores. O layout de computador vale a partir de 1100 px (breakpoint `desk`, definido em `src/index.css`); abaixo disso, as telas se reorganizam. Classes `max-desk:` valem só em telas menores.

## Publicar no GitHub Pages

Defina o nome do repositório antes do build, por exemplo para um repositório chamado `tabuada`:

```bash
VITE_BASE=/tabuada/ npm run build
```

No Windows (PowerShell): `$env:VITE_BASE="/tabuada/"; npm run build`
