# Notare

Sistema aberto, local e multiusuário de atendimento, triagem e gestão operacional via WhatsApp para **tabelionatos de notas e cartórios**, desenvolvido em Node.js 22+ e SQLite (WAL) com interface enxuta, ícones SVG unificados e modos claro e escuro.

## Principais recursos

- **Configuração institucional (`config.js`):** personalize nome do cartório, cidade, UF, logotipo, rótulo de guia de emolumentos e módulos opcionais (`protesto`, `daje`) sem alterar o código-fonte.
- **Painel Inicial (Início / Radar do Tabelionato):** tela inicial ao entrar, priorizando em tempo real quem precisa de atenção agora (aceites pendentes, clientes aguardando resposta por tempo de espera e fila livre), faixa de pulso clicável, destaques do Top 3 do Ranking e panorama por setor.
- **Atendimento multiusuário por setor:** perfis `admin`, `triagem`, `notas` e `protesto`, fila com posse atômica (`Assumir`), notas internas sigilosas e transferências com aviso ao cliente e aceite explícito.
- **Identificação automática e função:** cada mensagem enviada ao WhatsApp sai identificada em negrito com nome completo e função cadastrada (`*Nome - Função:*`), além de saudação automática ao assumir.
- **Arquivos, áudios e ações em mensagens:** envio de anexos até 10 MiB (incluindo colar imagem com `Ctrl+V`), gravação de áudio pelo navegador, player com velocidade `1× / 1.5× / 2×`, além de **Editar texto** e **Apagar para todos** (inclusive em mensagens automáticas).
- **Acervo do WhatsApp e Histórico unificado:** sincronização priorizando mensagens mais recentes, busca por texto/telefone/tipo de mídia, recuperação sob demanda de anexos arquivados e envio direto de mensagens, arquivos e áudios pelo próprio acervo.
- **Ranking público com pódio institucional:** aba dedicada visível para toda a equipe com pódio `2 — 1 — 3`, fotos de perfil sincronizadas, ordenação por **Avaliação**, **Finalizados** ou **Horas online**, destaque **Você** e exportação CSV/PDF.
- **Aba Usuário (Perfil próprio):** cada funcionário pode alterar seu nome completo, função no tabelionato, senha e incluir/atualizar sua foto de perfil (JPEG, PNG ou WebP até 2 MiB), refletida instantaneamente no Ranking, Início, Equipe e barra lateral.
- **Protocolo automático e automação opt-in:** protocolo exclusivo por ciclo (`NT-00000001`), boas-vindas com menu numerado roteável por setor, aviso de ausência fora do expediente e pesquisa opcional de satisfação (1 a 5).
- **Produtividade e continuidade:** busca rápida global (`Ctrl+K`), modo claro/escuro persistido, auditoria, banco SQLite em modo WAL e backup consistente com SHA-256 e teste de restauração.

## Requisitos e execução

Use **Node.js 22.12+** (recomendado 22.23+).

```bash
npm ci --ignore-scripts
npm run live
```

### Atalhos no Windows

- **`Iniciar-Atendimento.cmd`** — inicia o servidor local em [http://127.0.0.1:8787](http://127.0.0.1:8787) (dados em `~/.notare`).
- **`Testar-Atendimento.cmd`** — inicia o ambiente piloto isolado em [http://127.0.0.1:8788](http://127.0.0.1:8788) (dados em `%LOCALAPPDATA%\Notare\piloto-multi`).
- **`Iniciar-Equipe.cmd`** — inicia em rede interna com HTTPS (`https://<ip>:8443`) e backup diário automático (veja [deploy/WINDOWS.md](./deploy/WINDOWS.md)).

No primeiro acesso, crie uma senha forte de administrador no terminal e entre como **`admin`**. Crie as contas individuais da equipe em **Equipe** antes de vincular o WhatsApp em **Configurações**.

### Ambiente de treinamento offline

Abra `index.html` diretamente no navegador para explorar o modo demonstração com dados fictícios (ou `tutorial.html` para o guia interativo). O comando `npm start` mantém disponível a caixa isolada de teste único, e `npm run cloud` mantém a opção alternativa via Cloud API ([whatsapp/LEIA-ME.md](./whatsapp/LEIA-ME.md)).

## Documentação

- [API e protocolo do servidor](./live/API.md)
- [Sistema visual e diretrizes de design](./DESIGN.md)
- [Arquitetura do projeto](./docs/arquitetura.md)
- [Implantação e backups](./deploy/README.md) · [Configuração Windows HTTPS](./deploy/WINDOWS.md)
- [Roteiro de homologação](./HOMOLOGACAO.md)
- [Pesquisa de atendimento notarial](./ATENDIMENTO-NOTARIAL.md) · [Revisão jurídica preliminar](./REVISAO-JURIDICA.md)

## Segurança e privacidade

- **Sessões e dados fora do repositório:** SQLite, anexos, fotos de perfil, backups e sessão do WhatsApp ficam sempre em `NOTARE_HOME`, nunca dentro do projeto Git.
- **Proteções HTTP:** cookies `HttpOnly` e `SameSite=Strict`, validação estrita de `Host`, `Origin` e `Sec-Fetch-Site`, CSP restritiva (`default-src 'self'`) e senhas derivadas com `scrypt` + sal individual.
- **Conexão não oficial:** o vínculo por QR Code via `@whiskeysockets/baileys` não utiliza a API oficial da Meta e pode sofrer desconexões ou restrições. Valide com um número dedicado de teste antes de operar em produção.

## Testes automatizados

```bash
npm test
npm run test:ui
```

- `npm test` valida armazenamento, API multiusuário, canal WhatsApp, acervo, recuperação de mídia, fluxo de atendimento, perfil/foto, dashboard/ranking e backup/restauração em WAL.
- `npm run test:ui` executa testes end-to-end no navegador (desktop e móvel), acessibilidade, painel ao vivo, dashboard, ranking, perfil do usuário, assinatura, ações em mensagens e acervo.

## Autor e licença

- **Autor:** Henrique ([@PoxaRicky](https://github.com/PoxaRicky))
- **Licença:** [MIT](./LICENSE)
