# AGENTS.md — Rabisco TI

Professor na TV (notebook espelhado, 1366×768), uma mesa de desenho (Chromebook com mouse ao lado da TV) e alunos no
Chromebook (1366×768). Textos em português com acentos.

## Como funciona
- O professor cria a sala (`#professor`), escolhe o tempo do desenho (2–10 min) e o intervalo entre palpites (5–30 s).
- A mesa abre `#mesa`, digita o código e mostra um número; o professor aprova na TV conferindo o número (um aluno não vira mesa sozinho).
- 20 rodadas, 24 peças (sobra escolha até o fim). O sorteado escolhe entre 2 peças. Sem mesa conectada, o próprio Chromebook do sorteado vira a mesa.
- Os Chromebooks dos alunos não recebem o desenho: só o campo de palpite. Cada palpite aparece no balão do aluno na TV.

## Arquitetura
- `shared/pecas.ts`: as 24 peças (nome, categoria, frase da revelação, respostas aceitas, fotos em `web/public/pecas/`).
- `shared/palpite.ts`: correção (`certo`, `quase` = erro de digitação, `perto` = uma palavra da resposta, `errado`), filtro de palavrões e dica.
  "Quase" nunca aparece escrito na TV (seria a resposta). Toda regra nova ganha teste em `tests/palpite.test.ts`.
- `shared/protocolo.ts`: eventos. `shared/regras.ts`: constantes (rodadas, tempos, pontos, resolução do quadro 1200×1000, cores).
- `server/jogo.ts`: regras sem rede, relógio injetável (`tests/jogo.test.ts`). `view()` monta o estado de cada papel:
  a peça só vai para quem desenha (`segredo`); balões e pedidos de mesa só para a TV.
- `server/index.ts`: Socket.IO sem Express (`/health` direto no `http`). Traços vão só para a sala `CODE:tv`, sem ack.
  Sala parada por `OCIOSO_MS` desconecta todos (o Render free dorme).

## Desenho (`web/src/quadro.ts`)
- Mesma lista de operações nos dois lados: traço (lápis/borracha, borracha = branco), formas (`l`, `r`, `o`), balde (`f`), desfazer (`u`), limpar (`x`).
- A mesa desenha na hora e envia só os pontos novos a cada 30 ms (`desenho:traco`). Formas mandam prévia volátil a cada 40 ms.
- O servidor guarda o registro da rodada (traços emendados): TV ou mesa que recarregam recebem `quadro` e redesenham.

## Telas (`web/src`)
- `Tv.tsx`: folha no meio, turma dos dois lados (`Plateia`, linhas com container queries: com turma grande o nome fica ao lado do balão).
  Balão de palpite apaga e digita o texto novo (`Digitando`). Doca discreta no canto da folha (dica `D`, exemplos `E`, encerrar, ajustes, som).
  Galeria do fim guardada no `sessionStorage` da TV.
- `Mesa.tsx`: ferramentas, espessuras, 15 cores + cor livre, desfazer/limpar, atalhos (B, E, G, L, R, O, [ ], Ctrl+Z). Exemplos bloqueados até o professor liberar.
- `rabiscos.tsx`: um desenho simples em SVG de cada peça. `Aluno.tsx`: palpite com contagem no botão. `som.ts`: Web Audio, só na TV.
- Estilo em `estilo.css` (IBM Plex Sans, folha branca na moldura clara, uma cor de destaque). Animações só com transform/opacity.

## Verificação
`npm run check && npm test && npm run build`, depois `npm run e2e` com servidor (`npm run dev:server`) e Vite (`npm run dev:web`) rodando.
Os prints ficam em `qa-evidence/`. Em produção:
`E2E_URL=https://fernandobalbino.github.io/rabisco-ti/ SERVER_URL=https://rabisco-ti.onrender.com OUT=qa-evidence/producao node scripts/e2e.ts`.
