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
- **Overworld com câmera**: a sala (900×680) é maior que a tela — a câmera
  segue o personagem e é travada nas bordas da sala. 3 alvos de teste
  espalhados pelo espaço, joystick virtual (arraste) + botão "Interagir"
  para mobile, também jogável com WASD/setas no desktop.
- **Sprite do personagem**: o jogador é desenhado a partir de uma
  spritesheet própria (4 direções × 4 quadros de caminhada) com animação
  conforme o movimento, em vez do círculo vetorial original. Veja a seção
  [Sprites do personagem](#sprites-do-personagem) abaixo.
- **Menu de batalha**: Lutar, Agir, Magia e Poupar (este último substitui
  automaticamente "Lutar" quando a mercê do alvo chega a 100%) — caixa e
  botões com acabamento de cantos em "L", estilo mira/HUD.
- **Som ao levar dano**: um efeito sonoro curto (sintetizado por código,
  sem arquivos de áudio) toca sempre que um disparo acerta o personagem na
  fase de esquiva. Pode ser desligado no painel de debug ("Som ao levar
  dano").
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

## Sprites do personagem

O caminho oficial para a arte do personagem é `public/sprites/player.png`
— o `server.js` já serve essa pasta estaticamente, então basta substituir
o arquivo para trocar a arte, sem mexer em código.

- **Formato**: spritesheet única, 4 colunas (quadros de caminhada) × 4
  linhas (direções: baixo, esquerda, direita, cima), quadro de 60×113 px
  (sheet completa: 240×452 px). Esses valores ficam no topo do
  `game.js`, na constante `SPRITE` — mude `frameW`/`frameH`/`cols`/`rows`
  se usar outro tamanho.
- **Arte atual**: extraída da referência 4×4 enviada (fundo removido
  preservando cabelo/calça pretos, quadros alinhados pelos pés para não
  "flutuar" ao animar). É arte com cor própria — o jogo desenha os quadros
  como estão, sem tingimento; a cor do núcleo escolhida na tela de seleção
  agora aparece como um brilho suave ao redor do personagem e na esfera de
  esquiva da batalha, em vez de colorir a arte.
- **Reserva automática**: se o arquivo não existir ou não carregar, o
  jogo volta sozinho a desenhar o círculo vetorial de antes — nada
  quebra.
- **Placeholder procedural**: `generate_sprite.py` (usa Pillow) gera um
  boneco simples caso você queira recomeçar do zero ou testar o pipeline
  sem arte própria — não é o que está em uso agora.
- **Por personagem**: hoje os 3 arquétipos compartilham a mesma
  spritesheet. Para dar uma arte própria a cada um, adicione um campo
  `sprite` em cada preset (`PRESETS`, em `game.js`) e use esse caminho em
  vez de `SPRITE.src` fixo.

## Sobre a interface de batalha (caixa e menu)

Duas das imagens de referência enviadas mostravam uma caixa com cantos
ornamentados e um menu "Lutar/Agir/Item/Poupar" muito próximos do estilo
visual e da estrutura de menu do Undertale/Deltarune — algo bem específico
e reconhecível dessas obras, não só uma convenção genérica do gênero.
Optei por não embutir esses dois arquivos de imagem diretamente no jogo.
Em vez disso, apliquei a mesma ideia (caixa de batalha + botões de ação)
com um acabamento visual próprio do projeto — cantos em "L" (estilo
mira/HUD) nas cores já usadas no jogo — e mantive os rótulos Lutar/Agir
(sinônimos diretos do que já existia) e Poupar (que já era dinâmico no
menu). Não incluí "Item" como opção separada porque isso exigiria um
sistema de inventário real, que ainda não existe — o 4º botão continua
sendo "Magia" (custa PN). Se quiser, posso implementar um sistema de itens
de verdade num próximo passo.

## Estrutura

```
├── package.json
├── render.yaml
├── server.js
├── generate_sprite.py     (gera o placeholder da spritesheet)
└── public/
    ├── index.html
    ├── style.css
    ├── game.js
    └── sprites/
        └── player.png     (spritesheet do personagem, veja acima)
```

## Observações

- Todo o conteúdo (nomes, arte simples em canvas, mecânicas) é original,
  apenas inspirado no gênero de RPGs com esquiva em caixa — não usa
  personagens, nomes ou arte de nenhum jogo existente.
- Não há dependências além do Express no servidor; o jogo em si roda
  inteiramente no navegador.
