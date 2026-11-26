# Rabisco TI

Desenhe a peça, a turma adivinha. Um aluno desenha um periférico ou uma peça do computador na mesa ao lado da TV;
o resto da turma manda palpites pelo Chromebook e vê tudo na TV: o desenho ao vivo e o palpite de cada um num balão.

- **Jogar:** https://fernandobalbino.github.io/rabisco-ti/
- **Professor (TV):** https://fernandobalbino.github.io/rabisco-ti/#professor
- **Mesa de desenho:** https://fernandobalbino.github.io/rabisco-ti/#mesa

## Na aula
1. No notebook da TV, abra o link do professor, escolha o tempo do desenho e o intervalo entre palpites e crie a sala.
2. No Chromebook com mouse ao lado da TV, abra o link da mesa e digite o código. Aprove na TV conferindo o número.
3. Os alunos abrem o site no Chromebook, digitam o código e o nome.
4. "Sortear quem desenha": a roleta escolhe, o sorteado vai até a mesa e escolhe entre 2 peças.
5. No canto da folha, discretos: dica (uma letra por clique, tecla D), liberar exemplos na mesa (tecla E), encerrar a rodada e ajustes.
6. São 20 rodadas; no fim aparecem o pódio e a galeria dos desenhos.

O servidor gratuito do Render dorme quando ninguém usa: abra a sala 1 minuto antes da aula.

## Desenvolvimento
```bash
npm install
npm run dev:server   # Socket.IO na porta 3000
npm run dev:web      # Vite em http://localhost:5173/rabisco-ti/
npm run check && npm test && npm run e2e
```

Front-end no GitHub Pages (`.github/workflows/pages.yml`); servidor de tempo real no Render (`render.yaml`).
