# Gambiarra Agent

Escritório em pixel art para acompanhar as sessões do GambiarraInfinite v5 no Windows.

### Sem navegador

Na pasta do projeto, use `py -3 gambiarra.py janela` para abrir o escritório nativo (Tk) ou `py -3 gambiarra.py terminal` no terminal integrado da IDE. `terminal --once` imprime um resumo. Para eventos ao vivo do GambiarraInfinite, mantenha `py -3 monitor.py` rodando. No VS Code, abra **Terminal → Executar Tarefa → Gambiarra Agent: terminal**.

Em outro console, `py -3 gambiarra.py run git status` acompanha um executável, preserva entrada e saída e devolve o código de saída. Funciona também com um CLI interativo: o painel mostra o ciclo do processo; as ferramentas internas dependem de um adaptador por agente. Os argumentos e a saída não são gravados.

Na pasta do projeto, execute `py -3 monitor.py` e, em outro terminal, `py -3 escritorio.py`. Abra http://127.0.0.1:8767/. O monitor considera sessões abertas na pasta do projeto. Os eventos ficam no computador.

O pacote `escritorio-web` já vem compilado. Para editar a interface, use `fonte/webview-ui`. Em `fonte`, instale as dependências com `npm ci --include=dev --workspace webview-ui --ignore-scripts`; em `fonte/webview-ui`, execute `npm exec -- vite build --mode gambiarra --outDir ../../escritorio-web`.

A interface deriva de [Pixel Agents](https://github.com/pixel-agents-hq/pixel-agents); os créditos e avisos de licença estão preservados no fonte. Veja o [histórico do Gambiarra Agent](CHANGELOG.md).
