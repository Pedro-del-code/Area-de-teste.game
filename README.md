# Câmara de Testes — RPG (protótipo)

Ambiente de testes para personagens de um RPG com combate inspirado em jogos
estilo "esquiva em caixa" (bullet-hell): você monta um personagem, anda por
uma sala de teste e entra em combates de treino contra alvos, usando um menu
de ações por turno (Ataque, Ato, Magia, Defesa) intercalado com uma fase de
esquiva onde o "núcleo" do personagem pode trocar entre três modos de
movimento. Feito 100% com HTML5 Canvas + JavaScript puro (sem frameworks),
pensado primeiro para toque em celular.

## Mecânicas incluídas

- **Seleção e ajuste de personagem**: 3 arquétipos originais (Vex, Isolde,
  Bram) com sliders para editar PV, ATQ, DEF, PN máximo e velocidade antes
  de testar, além de cor do núcleo customizável.
- **Overworld**: sala com 3 alvos de teste, joystick virtual (arraste) +
  botão "Interagir" para mobile, também jogável com WASD/setas no desktop.
- **Batalha por turnos**: Ataque (minigame de barra de tempo), Ato (opções
  que alteram agressividade/mercê do alvo, permitindo poupar ao final),
  Magia (custa PN, vira habilidade especial única quando o PN está cheio) e
  Defesa (reduz dano recebido e gera PN extra).
- **Fase de esquiva**: arraste o dedo (ou use as setas) para desviar dos
  disparos dentro da caixa de batalha. Três padrões — Chuva, Espiral e
  Paredes.
- **Modo do Núcleo**: durante a esquiva é possível trocar entre `Livre`
  (movimento em 8 direções), `Peso` (gravidade + toque para impulsionar) e
  `Trilho` (fixo em três faixas horizontais) para testar como cada um se
  comporta contra cada padrão de disparo.
- **Painel de debug** (ícone ⚙): editar PV/PN/ATQ/DEF em tempo real, modo
  deus (invencível), exibir hitboxes, forçar um padrão de disparo
  específico, ajustar a dificuldade e reiniciar o personagem — além de um
  registro dos últimos eventos de teste.

## Rodando localmente

```bash
npm install
npm start
```

Depois acesse `http://localhost:3000` (o Express usa a porta da variável
`PORT`, com fallback para 3000).

## Publicando no Render.com

Este projeto já inclui um `render.yaml`, então o jeito mais rápido é o
deploy via Blueprint:

1. Suba esta pasta para um repositório no GitHub (ou GitLab).
2. No painel do Render, clique em **New +** → **Blueprint**.
3. Selecione o repositório. O Render vai ler o `render.yaml` e configurar
   sozinho o serviço `camara-de-testes-rpg` (Node, `npm install` como build
   e `npm start` como start).
4. Confirme e aguarde o build — a URL pública aparece no painel do serviço
   ao final do deploy.

### Alternativa manual (sem Blueprint)

1. **New +** → **Web Service** → conecte o repositório.
2. Runtime: `Node`.
3. Build Command: `npm install`.
4. Start Command: `npm start`.
5. Plano: `Free` (ou o de sua preferência) → **Create Web Service**.

O Render injeta automaticamente a variável `PORT`, que o `server.js` já
respeita — não precisa configurar nada extra.

## Estrutura

```
├── package.json
├── render.yaml
├── server.js
└── public/
    ├── index.html
    ├── style.css
    └── game.js
```

## Observações

- Todo o conteúdo (nomes, arte simples em canvas, mecânicas) é original,
  apenas inspirado no gênero de RPGs com esquiva em caixa — não usa
  personagens, nomes ou arte de nenhum jogo existente.
- Não há dependências além do Express no servidor; o jogo em si roda
  inteiramente no navegador.
