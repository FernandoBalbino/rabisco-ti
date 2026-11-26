# Design QA — Rabisco TI

Verificado com `npm run e2e` (Chrome, TV 1366×768, mesa 1366×768, dois alunos em Chromebook 1366×768, 10 robôs, tela estreita 412×860).
Prints em `qa-evidence/`.

| Tela | Print | Conferido |
| --- | --- | --- |
| Criar sala | `00` | Tempo do desenho (2–10 min) e intervalo entre palpites (5–30 s) |
| Mesa: conectar | `01`, `02`, `05` | Número grande na mesa; TV pergunta "A mesa mostra o número?"; mesa pronta |
| Sala de espera (TV / aluno) | `03`, `04` | Código gigante, endereço, ajustes, status da mesa, turma dos dois lados |
| Sorteio | `06`, `07` | Roleta de nomes com tique e parada, confete, "Vá até a mesa de desenho!" |
| Escolha | `08`–`10` | Mesa com 2 peças; TV "fulano está escolhendo a peça" (digitação) e barra de tempo; aluno informado |
| Desenho ao vivo | `11`, `12` | Retângulo, balde, formas, lápis e círculo aparecem iguais na TV |
| Balões | `13`, `20` | Palpites grandes, até 2 linhas; troca de palpite apaga e digita o novo |
| Aluno | `14`, `15`, `19` | Botão "Enviar em N s"; "Está perto!"; "Você acertou!" trava o campo |
| Dica e exemplos | `16`, `17` | Letras aparecendo na TV; exemplos (rabisco + fotos) só depois de liberar |
| Acerto | `18` | Linha verde, "Acertou! 1º", contagem "2 de 11", confete no aluno |
| Doca do professor | `21`, `25` | Apagada no canto, aparece ao passar o mouse; ajustes no meio do jogo |
| Revelação | `22`–`24` | Nome, categoria, frase, desenho × peça de verdade, quem acertou com pontos |
| Pódio | `26`, `27` | Top 3, ranking, galeria dos desenhos; aluno vê a posição |
| Tela inicial estreita | `28` | Formulário inteiro sem rolar de lado |

Checklist: sem erros no console; a peça não chega à TV nem aos alunos antes da revelação (`tests/jogo.test.ts`);
"quase" não é escrito na TV; animações só com `transform`/`opacity`; `prefers-reduced-motion` desliga o movimento.
