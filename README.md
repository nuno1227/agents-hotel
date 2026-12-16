<div align="center">

# Agents Hotel

**Acompanhe uma equipe de IA em um hotel de pixel art.**

[Baixar extensão para VS Code e Antigravity](https://github.com/nuno1227/agents-hotel/releases/latest/download/agents-hotel.vsix) · [Abrir pelo terminal](#pelo-terminal) · [Baixar NZ Code](https://github.com/nuno1227/nzcode/releases/latest/download/NZ-Code-Setup-x64.exe)

[![Prédio do Agents Hotel 1.7.0 com navegação lateral e elevador](docs/hotel-170-predio.png)](docs/hotel-170-predio.png)

*Agents Hotel 1.7.0 · Projeto de demonstração Jardim.*

[Ver a mesa-redonda](docs/hotel-140-mesa.png) · [Explorar a cidade](docs/hotel-150-cidade.png) · [Visitar a cafeteria](docs/hotel-140-cafe.png) · [Novidades](CHANGELOG.md)

</div>

Escreva um pedido e acompanhe a equipe pelo elevador. Clique em uma etapa para ler a entrega ou abra **Tarefas** para comparar os arquivos alterados.

## Qual versão usar?

| Onde você trabalha | Como abrir o Hotel | De onde vêm os modelos |
| --- | --- | --- |
| [NZ Code](https://github.com/nuno1227/nzcode) | Já vem integrado. Pressione **Ctrl + Shift + G**. | Provedores conectados no NZ Code |
| Antigravity IDE | [Instale a extensão](#pela-extensão) e abra **Agents Hotel: Abrir hotel**. | Antigravity CLI, pelo comando `agy` |
| VS Code | [Instale a extensão](#pela-extensão) e abra **Agents Hotel: Abrir hotel**. | OpenCode local |
| Outra IDE com terminal no Windows | [Execute o lançador](#pelo-terminal) para abrir o painel no navegador. | OpenCode por padrão ou Antigravity com `--antigravity` |

A interface acompanha o tema do sistema ou da IDE. O cenário segue o horário local. O NZ Code tem distribuição e histórico próprios.

## Agents Hotel 1.7.0

### Veja o que mudou

[![Workspace com a conversa e a comparação da página antes e depois](docs/hotel-170-workspace.png)](docs/hotel-170-workspace.png)

Em **Workspace**, selecione um pedido. Arraste a divisória para dar mais espaço ao resultado ou use **Ampliar**. Em **Arquivos**, escolha uma alteração. Em **Prévia**, compare capturas da mesma largura. **Destacar** tenta abrir uma janela e oferece uma visualização interna quando o ambiente bloqueia pop-ups.

O **Estúdio** guarda cores, referências e orientações numa nota do Cérebro. Edite os códigos hexadecimais ou use as amostras para ajustar a paleta. Confira o [Estúdio em uso](docs/hotel-170-studio.png).

### Reproduza um defeito antes de aceitar a correção

1. Selecione **Equipe automática** e **Editar original**. Em **Ajustes**, habilite a inspeção visual para um projeto local de teste.
2. Ative **Testar como usuário**. Experimente **Clicar** em `Abrir` e **Conferir texto** com `Bem-vindo`. Autorize o roteiro após revisar os passos.
3. Peça a correção. O navegador testa antes da edição e depois de cada tentativa, em 1440 e 390 px. Confira as capturas em **Workspace → Prévia** e a entrega em **Tarefas**.

Cada roteiro aceita até dez passos e usa dados fictícios. Requisições de escrita como POST são bloqueadas. Para testar login, simule a resposta localmente. Evite apontar o teste para serviços com dados reais.

### Oriente a equipe durante uma rodada

Abra **Maestro** para pausar entre etapas, retomar ou enviar uma orientação à equipe ou a um setor. Se o setor já terminou, a orientação aguarda uma próxima etapa dele. **Consultar dupla** usa duas chamadas extras de leitura, de Análise e Arquitetura. Esses controles se aplicam a rodadas simples. Ao final, avalie a entrega de 1 a 5 e consulte o tempo e o uso por setor.

Em **Ajustes**, ligue o piloto automático para limitar minutos, chamadas ao modelo, tokens e correções. O relógio continua durante as pausas. O limite de tokens depende do consumo informado pelo provedor e é verificado antes da próxima chamada. Uma chamada em andamento pode ultrapassá-lo. Zero correções encerra na primeira revisão. Os demais limites ficam desligados em zero.

Para habilitar seleção pelo histórico, desmarque a opção de modelo único. O Hotel só considera modelos disponíveis do mesmo provedor com pelo menos quatro rodadas por setor neste projeto. A avaliação é da entrega inteira. A escolha explícita de um modelo por setor tem prioridade.

### Memória em Markdown

No **Cérebro**, navegue pelos links entre notas e revise sugestões de habilidades por função antes de aprová-las. **Indexar** registra caminhos e declarações de até 480 arquivos em uma varredura limitada, que pode ser parcial. Repita após mudanças grandes. Para compartilhar uma convenção, habilite a biblioteca global nos projetos desejados e crie a nota em **Global**. As notas locais continuam separadas.

## Também incluído desde a última publicação

### Cérebro e revisão por requisito · 1.6.0

[![Editor e navegação entre notas Markdown no Cérebro](docs/hotel-160-cerebro.png)](docs/hotel-160-cerebro.png)

Abra **Cérebro → Nova nota** para registrar uma convenção do projeto. Use a etiqueta `fixa` para priorizar a nota nas buscas e `[[Título da nota]]` para relacionar páginas. Salve com **Ctrl + S**. Em **Pasta .md e biblioteca global**, copie o caminho para abrir as notas no seu editor.

Com **Usar Cérebro** ativo, a equipe recebe trechos relevantes de até quatro notas por consulta. Ao encerrar a rodada, o Hotel registra descobertas, decisões, arquivos ou pendências úteis e evita duplicatas. A memória é separada por projeto e pasta de dados do aplicativo. Edições diferentes podem ter pastas distintas. Não há sincronização automática entre elas. Evite registrar segredos. A filtragem automática não reconhece todos os dados sensíveis.

Nas edições da **Equipe automática**, abra **Tarefas** para ver a lista do Maestro. Cada requisito precisa de uma evidência relatada. Uma verificação indisponível pode exigir uma decisão sua. Em **Ajustes**, desmarque **Usar o mesmo modelo em todas as etapas** se quiser permitir a configuração por função.

**Inspeção visual opcional.** Em **Editar original**, escolha a equipe automática e marque a captura em **Ajustes** para a próxima rodada. Sem endereço, o Hotel procura um `index.html` na raiz. Também é possível informar uma página HTTP em localhost com porta ou autorizar o servidor de desenvolvimento local Vite ou Next. Use apenas projetos confiáveis. Requer Python 3 com Playwright, Edge ou Chrome e modelo com suporte a imagens.

O especialista em design e a revisão recebem capturas de desktop e celular. As imagens ficam na pasta de dados local e podem conter informações privadas. A referência opcional aceita uma URL HTTPS pública sem parâmetros. Páginas com login, redirecionamentos ou recursos de outras origens podem precisar de conferência manual. Os testes cobrem a página indicada. Fluxos de compra, login e outras interações precisam de verificações próprias.

### Modo Diretor · 1.5.0

Abra **Diretor** ao lado de **Cidade**. A estrela fixa os hotéis favoritos no início da lista. As capturas usam projetos e valores de demonstração.

![Projetos, equipes e consumo no Diretor](docs/hotel-150-diretor.png)

| Aba | O que fazer |
| --- | --- |
| Projetos | Veja quantas equipes estão ocupadas, quem aguarda aprovação e qual hotel teve problemas. |
| Entregas | Consulte as últimas 150 entregas da instância, marque uma entrega como lida ou abra a tarefa. |
| Fila | Pause novos inícios no hotel atual, arraste pedidos, escolha uma das quatro prioridades ou indique qual pedido precisa terminar antes. |
| Consumo | Defina limites diários de tokens e chamadas para o hotel e para a cidade. Verifique a média histórica antes de começar. |
| Memória | Salve convenções, aceite sugestões com base nos pedidos anteriores e escolha se erros recentes podem ajudar o próximo agente. |

**Controle de gastos.** Ao atingir um limite, abra a fila para autorizar um pedido específico. Zero desativa o limite. A contabilização usa os dados disponíveis no motor local. O total pode divergir da fatura do provedor, especialmente quando uma rodada atravessa a meia-noite, há tentativas repetidas ou faltam medições. Pedidos em andamento continuam. A estimativa usa uma média, sem garantia de preço.

**Antes de restaurar.** Na entrega do hotel aberto, clique em **Arquivos → Comparar**. A captura guarda cópias locais de textos existentes antes da edição direta, com limites aproximados de 5 mil entradas, 16 MB no total e 500 KB por arquivo. Ignora pastas ocultas, saídas de compilação comuns e alguns nomes sensíveis. Trate essas cópias como dados privados. Confira os dois lados antes de substituir um arquivo. Alterações detectadas após a captura final bloqueiam a restauração. Alterações externas durante a rodada podem entrar na comparação. Use Git ou backups para o projeto completo.

**Filas e segurança.** Uma pasta temporariamente indisponível recebe duas novas tentativas antes da intervenção manual. Pedidos dependentes aguardam a conclusão bem-sucedida. Se a dependência foi cancelada, remova o vínculo. Ao trocar de projeto, o modo volta para **Só analisar**. Conceder acesso de escrita à mesma pasta extra pode impedir edições simultâneas em dois hotéis, inclusive ao compartilhar Documents ou o Vault.

**Cidade e reunião.** Alterne entre mapa e lista. Use + e − para ajustar a quantidade de prédios. Na mesa, escolha **Cinema** para destacar a fala ou **Leitura** para liberar espaço. Os pareceres abertos permanecem visíveis quando uma nova fala chega.

### Uma equipe por projeto

Inicie um pedido no primeiro hotel. Em **Cidade**, abra outro projeto, escolha o modelo e envie um segundo pedido. O primeiro continua trabalhando enquanto o painel estiver aberto. Volte à cidade para acompanhar as janelas acesas, as etapas e as filas. Quando uma equipe precisar de você, clique no aviso para abrir o hotel certo.

![Cidade com projetos simultâneos, filas e uma aprovação pendente](docs/hotel-150-cidade.png)

A imagem mostra uma cidade de demonstração. Em **Cidade → Limite global**, escolha de 1 a 6 execuções em paralelo, com 3 por padrão. O limite vale para os hotéis da mesma instância. Cada alternativa de uma proposta ocupa uma vaga. Reduzir o limite preserva o trabalho em andamento. O consumo em tokens depende dos pedidos, modelos e agentes acionados.

Cada pasta tem modelo selecionado, fila e histórico próprios. Uma edição direta bloqueia outra execução na mesma árvore de pastas. Projetos independentes podem editar em paralelo. Se um pedido aguardou na fila, confira as permissões antes de prosseguir com ações de terminal.

Em **Prédio → Cidade**, escolha um dos últimos 24 projetos ou personalize a fachada. Na **Cafeteria** e no **Descanso**, as pausas são visuais e não consomem tokens.

Para comparar alternativas antes de editar, abra **Cidade → Reunião → Reunião rápida**. Escreva a pauta e clique em **Iniciar**. Análise, Arquitetura e Planejamento compartilham três pareceres em modo de leitura, com consumo de IA.

### Mesa-redonda panorâmica

Análise, Arquitetura e Planejamento discutem duas alternativas em seis falas. Acompanhe os votos, baixe a ata e revise a decisão antes de autorizar a implementação. Para uma consulta mais curta, escolha a reunião rápida com três pareceres.

A sala acompanha a luz da cidade. O destaque indica quem fala e os cartões mostram o voto de cada agente. Exemplo de reunião simulada com placar de 2 a 1.

![Mesa-redonda com votação](docs/hotel-140-mesa.png)

### Por dentro do hotel

![Recepção](docs/hotel-140-recepcao.png)

![Cafeteria](docs/hotel-140-cafe.png)

![Sala de descanso](docs/hotel-140-descanso.png)

- **Comece pelo editor.** Selecione um trecho salvo ou em edição, clique com o botão direito e escolha **Agents Hotel: Perguntar sobre a seleção**. Confirme as linhas e a pasta. A seleção só acompanha o pedido quando você o envia.
- **Veja o plano antes de gastar tokens.** Escreva o pedido, use **Shift + Enter** para quebrar linha e clique em **Plano**. A estimativa local mostra setores e modelo base. Uma revisão pode ser acrescentada conforme o risco ou o resultado das verificações.
- **Ajuste o ambiente.** Em **Ajustes**, escolha o clima e salve convenções do projeto. Com **Memória** ligada, os agentes recebem essas convenções. Sugestões de preferências recorrentes só são salvas quando você as aceita.
- **Acompanhe a equipe.** O painel se adapta à altura da janela. Use o botão de expandir para entrar no modo imersivo e Esc para sair. Os números do elevador correspondem aos andares. O desembarque acontece em sequência mesmo quando os setores trabalham juntos.
- **Confira a entrega.** Em **Tarefas → Resumo e alterações**, veja os resultados, pendências e diferenças das etapas de escrita. Busque arquivos por nome e filtre por autoria. Uma escrita confirmada indica que a ferramenta registrou a edição. Alterações externas simultâneas também podem aparecer. Diferenças longas são abertas sob demanda. Arquivos binários e textos que ultrapassem 500 KB por arquivo ou 32 MB no total têm comparação por tamanho e data. Pastas geradas, arquivos ocultos e alguns formatos sensíveis ficam fora da comparação. Use **Continuar com contexto** para vincular o próximo pedido a um resumo da rodada anterior. O histórico mostra um atalho para voltar à origem.
- **Recupere após uma interrupção.** Em **Tarefas**, revise os pedidos pendentes. Quando há etapas concluídas, a tela indica quais serão preservadas e quais voltarão à fila. Confira efeitos parciais antes de confirmar, pois a etapa interrompida recomeça. Sem etapas salvas, a recuperação inicia o pedido completo. A recuperação não restaura autorização de terminal nem integração automática. Rotinas agendadas seguem a programação.

No Antigravity, para pedir um deploy, use **Editar original**, peça a publicação no texto e marque **Usar terminal e rede nesta rodada**. Aprove o comando quando o Hotel perguntar. Se a Qualidade identificar um comando pendente dentro do pedido, ela pode devolvê-lo a Desenvolvimento uma vez na mesma rodada.

Em **Ajustes → Acesso do Antigravity neste projeto**, escolha Obsidian Vault, Documents ou a pasta do usuário para disponibilizar arquivos sob demanda. Em Editar original, Desenvolvimento pode modificar arquivos nessa pasta. Os arquivos lidos pelo agente podem consumir tokens. Anexos manuais entram no pedido e ficam registrados no histórico.

A extensão avisa quando uma tarefa termina ou exige aprovação. O Hotel guarda rascunhos de texto, critérios, preferências e histórico localmente. Evite incluir segredos. Anexos e a seleção em preparação não fazem parte do rascunho.

Para delegar a escolha de modelo, ative **Escolha automática por dificuldade** em **Hotel e IA** e selecione **Automático** na barra. O Hotel prioriza as opções configuradas por dificuldade. Se faltarem, estima a categoria pelo nome do modelo e usa o preço informado pelo provedor para desempatar. O catálogo do Antigravity pode não informar preços. Modelos fixos de um perfil têm prioridade.

## Como o Hotel aprende e coordena o trabalho

Em **Hotel e IA**, o aprendizado local considera o histórico do projeto com Memória ligada. O modo automático combina a dificuldade com falhas, tempo e preços disponíveis. Você pode desativar o aprendizado. Em **Ajustes**, revise as sugestões baseadas nas suas preferências recorrentes antes de salvá-las.

O Hotel compara pedidos em andamento ou na fila por intenção, opções e conteúdo dos anexos. Reconhece variações comuns em português. A edição direta reserva a pasta e os arquivos inventariados para evitar duas escritas simultâneas do Hotel. Aplicativos externos continuam podendo editar arquivos.

Durante as pausas, os personagens conversam, leem, descansam e procuram itens da sala. A rotina depende da mobília, dos caminhos livres e das preferências de movimento.

## Primeiro pedido

1. Clique em **Escolher projeto** e confira a pasta em que quer trabalhar.
2. Escolha um modelo na barra do Hotel. No NZ Code e no modo OpenCode, abra **Hotel e IA** para ajustar o provedor e os modelos por dificuldade.
3. Selecione **Só analisar**, mantenha **Equipe automática** e clique em **Iniciar** depois de escrever seu pedido.

   > Leia o projeto e explique como rodá-lo. Indique qual arquivo abre a primeira tela e como testar uma mudança pequena. Não altere os arquivos.

4. Abra **Tarefas** para conferir as respostas. No NZ Code, use **Sessões da rodada** para consultar o trabalho de cada especialista.

| Modo | Quando usar |
| --- | --- |
| **Só analisar** | Para entender o projeto antes de editar. É a opção inicial do Hotel independente. |
| **Propor em uma cópia** | Para revisar a mudança separadamente antes de aplicá-la. Instale o Git para trabalhar com cópias. |
| **Editar original** | Para permitir alterações e comandos na pasta escolhida. Ao trocar de projeto, selecione novamente este modo. Confira a pasta antes de confirmar. |

Use projetos confiáveis e salve as alterações anteriores no Git. O provedor pode receber o pedido e o conteúdo necessário para executá-lo. Evite incluir senhas ou chaves.

## Explore o prédio

- **Prédio** — Clique em um andar para entrar. Abra **Layout**, mova os móveis e salve a sala. No NZ Code, use **Elevador** para recolher ou reabrir o painel lateral.
- **Equipes** — Escolha os especialistas e defina quais etapas dependem das entregas anteriores.
- **Tarefas** — Acompanhe o progresso, leia as entregas e confira se a revisão deixou alguma pendência.
- **Atividade** — Consulte as sessões e veja quais andares estão trabalhando.

No **NZ Code**, clique em **Log** para ler a saída da execução abaixo do prédio. Use **Esc** para fechar o painel. Dê dois cliques no cenário para restaurar o zoom.

Abra **Aparência** no NZ Code para mudar o cenário com o tema da IDE. Experimente **Ink** para ver a vila à noite ou **Cloud** para vê-la de dia. Você também pode desativar as animações.

## Instalação no Windows

Se você usa **NZ Code**, o Hotel já está incluído no [instalador para Windows x64](https://github.com/nuno1227/nzcode/releases/latest). Conecte um provedor nas configurações da IDE e siga para o [primeiro pedido](#primeiro-pedido).

Para a **extensão** ou o **lançador**, use Windows x64, Python 3.11 ou superior com Tk e o lançador `py`, Bun e o CLI correspondente ao seu ambiente. Confira as dependências no PowerShell.

```powershell
py -3 --version
py -3 -c "import tkinter"
bun --version
```

### Antigravity IDE

Instale o Antigravity CLI com suporte a ACP. Use `agy models` para conferir os modelos disponíveis. Se precisar conectar sua conta, execute `agy login` e consulte a lista novamente.

A extensão detecta o Antigravity e usa o próprio CLI para listar modelos e executar as etapas. A conta e o modelo do CLI podem ser diferentes dos selecionados no chat da IDE. Após ativar a extensão, abra um novo terminal integrado para herdar essa preferência.

No modo Antigravity, a análise usa o modo de planejamento. Somente a etapa de desenvolvimento autorizada permite edições. Com o terminal autorizado, pedidos de comando podem ser aprovados uma vez no Hotel. Sem resposta, o pedido é recusado após dois minutos. Histórico e agendamentos ficam separados dos do OpenCode.

No Antigravity, escolha **Editar original** e marque **Usar terminal e rede nesta rodada** na confirmação para permitir verificações no computador. Use apenas em projetos confiáveis. O agente de Desenvolvimento sai do ambiente restrito nessa rodada. O CLI pode executar ações permitidas pelas configurações locais. Quando pedir autorização para um comando, o Hotel mostra a pasta e os parâmetros. Você pode recusar ou permitir uma vez. Após dois minutos sem resposta, o Hotel recusa.

Em **Tarefas**, use **Preparar verificação das pendências** para preencher um novo pedido com o parecer anterior. Revise o texto antes de iniciar, especialmente se houver publicação em produção.

### VS Code e terminal comum

Instale o OpenCode. Confira a versão e conecte sua conta, se necessário.

```powershell
opencode --version
opencode auth login
```

### Pela extensão

1. Baixe o [arquivo agents-hotel.vsix](https://github.com/nuno1227/agents-hotel/releases/latest/download/agents-hotel.vsix).
2. Em **Extensões**, abra **⋯ → Instalar do VSIX** e selecione o arquivo.
3. Recarregue a janela e abra uma pasta de trabalho confiável.
4. Abra a aba **Agents Hotel** no painel inferior ou pressione **Ctrl + Shift + P** e escolha **Agents Hotel: Abrir hotel**. O Hotel usa a pasta aberta na IDE. Se houver várias pastas, usa a do arquivo ativo ou a primeira da lista. Você também pode trocar em **Escolher projeto…**.

Se o Hotel já estiver aberto, conclua suas tarefas antes de usar **Ctrl + Shift + P → Developer: Reload Window**.

A extensão requer suporte à API do VS Code 1.85 ou superior.

### Pelo terminal

[Baixe o ZIP](https://github.com/nuno1227/agents-hotel/archive/refs/heads/main.zip), extraia a pasta inteira e abra `agents-hotel.cmd`. Se preferir clonar o projeto, execute no PowerShell.

```powershell
git clone https://github.com/nuno1227/agents-hotel.git
Set-Location agents-hotel
.\agents-hotel.cmd
```

Para abrir com os modelos do Antigravity a partir de outro terminal, use `.\agents-hotel.cmd --antigravity` no lugar do último comando.

Mantenha a janela de controle aberta e rode uma instância por vez para evitar agendamentos duplicados. Para atualizar uma cópia clonada, use `git pull --ff-only` na pasta do projeto.

## Monitor clássico

Para observar sessões locais que já estão abertas, escolha **Agents Hotel: Monitor clássico** na paleta de comandos ou **Monitor clássico** na janela do lançador.

<details>
<summary>Ver o escritório, os ajustes e as fontes de atividade</summary>

[Escritório](docs/escritorio.png) · [Ajustes do monitor](docs/ajustes.png)

| Agente | Sinal observado no seu computador |
|---|---|
| Antigravity IDE | Gravações nos bancos de conversas do perfil local |
| Claude Code | Transcrições `.jsonl` em `~/.claude/projects` (também respeita `CLAUDE_CONFIG_DIR`) |
| Codex CLI | Rollouts locais em `~/.codex/sessions` (também respeita `CODEX_HOME`) |
| Gemini CLI | Históricos `session-*.json` em `~/.gemini/tmp/*/chats` |
| GambiarraInfinite | Eventos de ferramentas das sessões vinculadas à pasta aberta |

Nos adaptadores por arquivo, atividade significa **gravação recente**, não necessariamente execução de uma ferramenta. Cada fonte mostra até oito sessões atualizadas após a abertura do monitor. Sem nova gravação, o personagem entra em repouso após 12 segundos e sai após 30 segundos. Use uma sessão local com histórico habilitado. Chats hospedados apenas na nuvem não aparecem.

O serviço escuta em `127.0.0.1`. Os adaptadores por arquivo usam metadados e não enviam o texto das conversas ao painel.

</details>

## Código e licença

- [Motor e serviço local](hotel/) · [Interface do prédio](hotel/web/) · [Extensão](ide/) · [Editor das salas](fonte/webview-ui/)
- [Guia técnico e testes](hotel/README.md) · [Histórico de versões](CHANGELOG.md)

Agents Hotel é open source sob a [licença MIT](LICENSE). O escritório usa o trabalho de [Pixel Agents](fonte/LICENSE), de Pablo De Lucca. As imagens mostram dados de demonstração. O NZ Code é distribuído separadamente como instalador.
