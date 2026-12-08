# Créditos e licenças

Bibliotecas incluídas na pasta `vendor/`:

- `cube.js` / `solve.js` — cubejs 1.3.2, MIT. Repositório: https://github.com/ldez/cubejs. Licença: `vendor/LICENSE-cubejs.txt`.
- `three.module.min.js` — Three.js 0.180.0, MIT. Repositório: https://github.com/mrdoob/three.js. Licença: `vendor/LICENSE-three.txt`.
- `vision_bundle.mjs` e WASM — MediaPipe Tasks Vision 1.3.0, Apache License 2.0. Repositório: https://github.com/google-ai-edge/mediapipe. Licença: `vendor/LICENSE-mediapipe.txt`.
- `models/hand_landmarker.task` — modelo oficial MediaPipe Hand Landmarker, origem: https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task. Se a hospedagem não servir o binário, o app usa essa mesma origem como fallback.
- Space Grotesk e JetBrains Mono — arquivos de fonte locais usados pela interface.

O app usa `cubejs` para a representação cubie/facelet e o solucionador de duas fases de Kociemba. O modelo de câmera e os dados de imagem permanecem no dispositivo durante a sessão. O fluxo de vídeo segue a API local `detectForVideo` do MediaPipe Tasks Vision. Como fallback de hospedagem, o WASM da versão 1.3.0 é obtido do jsDelivr; a inferência continua local e o vídeo não é enviado.
