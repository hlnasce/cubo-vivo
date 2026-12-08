# Cubo Vivo — laboratório 3×3

Aplicação web estática para manipular um cubo virtual 3×3 com webcam opcional, mouse/toque ou teclado, e calcular uma solução local. O modelo matemático é a fonte de verdade: o renderizador só representa o estado.

## Executar localmente

Requisitos: **Python 3** para servir a página; **Node.js 20+** apenas para executar os testes. Não é necessário instalar dependências da aplicação: as bibliotecas de navegador usadas em produção estão incluídas localmente.

```sh
cd cubo-vivo
python3 -m http.server 8000
```

Abra `http://localhost:8000`. `localhost` é uma origem segura aceita pelos navegadores para pedir acesso à câmera. Em uma hospedagem, use HTTPS.

## Usar

1. Na abertura, escolha **Autorizar câmera** ou **Continuar sem câmera**. A página não pede acesso antes dessa escolha. Se negar ou não houver webcam, os controles por mouse, toque e teclado seguem disponíveis.
2. Abra **Tutorial para iniciantes** para ver iluminação, enquadramento da mão, escolha de face e calibração. A câmera só começa quando você autoriza na abertura ou aperta **Ativar câmera** no próprio tutorial.
3. Com a câmera ativa, mantenha a palma aberta e faça um deslize horizontal deliberado. Direita aplica o movimento selecionado; esquerda aplica o inverso. A pausa automática entre gestos ajuda a evitar giros acidentais; ajuste a sensibilidade se necessário.
4. O referencial dos comandos U/R/F acompanha o cubo quando você arrasta o palco. **F é sempre a face mais voltada para a câmera**; o rótulo mostra sua letra/color e as seleções indicam a face física correspondente. A troca de referência usa uma pequena histerese para evitar que oscile perto das diagonais. A solução calculada continua em notação padrão do cubo.
5. Use os botões de giro, os inversos, ou as teclas `U R F D L B`; `Shift` + tecla aplica o inverso no referencial visual atual. Arraste para orbitar e use `−`, `+`, a barra ou `↺` para ajustar/restaurar o zoom.
6. Embaralhamento usa 20 giros válidos derivados da seed mostrada; a mesma seed reproduz a mesma sequência. **Desfazer** recupera o estado anterior; **Reiniciar** volta ao estado resolvido.
7. **Calcular sequência** valida a legalidade, busca uma solução Kociemba em worker local e confere a sequência antes de habilitar **Executar**. A execução também confere exatamente o estado final.

## Testes

```sh
npm test
```

Cobrem movimentos básicos e inversos, algoritmos, scrambles com seed, histórico/desfazer, estados impossíveis e verificação de solução pelo solucionador.

## Dependências e licenças

- Three.js **0.180.0**, renderização WebGL local — MIT; licença em `vendor/LICENSE-three.txt`.
- cube.js / cubejs **1.3.2**, modelo matemático e algoritmo de duas fases de Kociemba — MIT; licença em `vendor/LICENSE-cubejs.txt`.
- MediaPipe Tasks Vision **1.3.0**, rastreamento de mão local via WASM; licença em `vendor/LICENSE-mediapipe.txt`.
- Modelo Hand Landmarker MediaPipe, empacotado em `models/hand_landmarker.task` para não depender de uma chamada remota durante o uso.
- Space Grotesk e JetBrains Mono, cópias locais para tipografia.

Consulte `CREDITS.md` e as licenças incluídas antes de redistribuir. A pasta-fonte inclui o modelo e o WASM para uso local. Se a hospedagem omitir binários `.task` ou `.wasm`, o site baixa os recursos de visão pelo jsDelivr e o modelo oficial do Google; isso baixa somente os recursos do modelo, nunca frames da câmera.

## Privacidade, segurança e limitações conhecidas

- A câmera só é solicitada ao clicar em **Autorizar câmera**. **Desligar câmera** encerra todas as faixas de vídeo. A captura, a inferência do modelo de mão e o solucionador são executados no navegador; o site não grava nem envia frames. Na página hospedada, o primeiro uso de gestos requer internet para obter WASM/modelo se os binários não forem servidos pela hospedagem.
- A câmera requer HTTPS ou `localhost`, permissão do navegador e um dispositivo compatível. A captura pode falhar por política do navegador, dispositivo ocupado ou falta de câmera; os controles manuais continuam funcionando.
- O gesto suportado é um deslize horizontal com a palma aberta e mão visível. Iluminação baixa, fundo confuso, oclusão ou saída do enquadramento podem pausar o rastreamento; o app informa quando não detecta mão. A sensibilidade é ajustável, mas o reconhecimento não é perfeito nem substitui os controles acessíveis.
- A renderização 3D precisa de WebGL; sem ele, o estado continua manipulável na representação em rede 2D.
- O solucionador inicializa tabelas localmente e pode levar alguns segundos; em hardware lento a busca pode exceder 90 segundos. Nesse caso não executa movimento e não declara o cubo resolvido.
- Esta é uma experiência de realidade aumentada de navegador: a imagem da câmera é o fundo da bancada e o cubo 3D é sobreposto no palco. Não estima a posição de um cubo físico nem lê o estado de um cubo real.
