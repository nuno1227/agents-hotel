# Pixel Gambiarra — plano de trabalho

Objetivo: abrir um escritório local e acompanhar uma sessão por personagem, usando o OpenCode com Gambiarra API e o agente do Antigravity.

## O que aproveitar

O [Pixel Agents](https://github.com/pixel-agents-hq/pixel-agents) já oferece o mesmo escritório no navegador e em uma extensão. Segundo o [guia de contribuição](https://github.com/pixel-agents-hq/pixel-agents/blob/main/CONTRIBUTING.md), `webview-ui/` desenha o escritório em React e Canvas, `core/` define as mensagens e `server/` mantém as sessões e transmite as mudanças por WebSocket. Hoje os sinais vêm de hooks do Claude e de seus históricos JSONL. Vamos adaptar a origem desses sinais e preservar o escritório.

## Ordem de implementação

1. **Base:** clonar o original nesta pasta em `upstream/`, registrar o commit de partida e abrir o escritório com os dados simulados do próprio projeto. Preservar licença e créditos.
2. **OpenCode/Gambiarra:** verificar os eventos de plugin disponíveis na versão instalada. Em um projeto de teste, pedir ao agente que leia e edite um arquivo. Registrar apenas ID da sessão, tipo de ferramenta, fase e horário. Confirmar início, leitura, edição e fim de turno antes de ligar o plugin ao servidor. A API de modelo continua configurada no CLI.
3. **Primeira entrega:** mapear esses sinais no servidor para animações do escritório standalone. Testar duas sessões simultâneas e atualizar a página: cada sessão deve manter seu personagem, sem duplicação. Fim de turno deixa o personagem livre; não encerra a sessão.
4. **Antigravity:** testar separadamente a exibição do painel no editor e a observação do agente nativo. Executar a mesma tarefa de leitura e edição e verificar se a versão instalada oferece hooks ou eventos documentados com ID de sessão. Se expuser apenas atividade geral, mostrar somente esse estado; se não houver sinal confiável, disponibilizar primeiro o painel para acompanhar o OpenCode dentro do editor.

Primeiro marco: abrir o OpenCode como de costume, pedir uma leitura seguida de edição e ver o mesmo personagem trocar de animação e voltar ao repouso. Depois validar pedidos de permissão e subagentes com exemplos reais.
