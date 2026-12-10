# Gambiarra Agent

Escritório em pixel art para acompanhar as sessões do GambiarraInfinite v5 no Windows.

Na pasta do projeto, execute `py -3 monitor.py` e, em outro terminal, `py -3 escritorio.py`. Abra http://127.0.0.1:8767/. O monitor considera sessões abertas na pasta do projeto. Os eventos ficam no computador.

O pacote `escritorio-web` já vem compilado. Para editar a interface, use `fonte/webview-ui`. Em `fonte`, instale as dependências com `npm ci --include=dev --workspace webview-ui --ignore-scripts`; em `fonte/webview-ui`, execute `npm exec -- vite build --mode gambiarra --outDir ../../escritorio-web`.

A interface deriva de [Pixel Agents](https://github.com/pixel-agents-hq/pixel-agents); os créditos e avisos de licença estão preservados no fonte. Veja o [histórico do Gambiarra Agent](CHANGELOG.md).
