# Notare

Sistema de atendimento e controle de fluxo de conversas para o **Tabelionato de Notas e Protesto de Casa Nova – BA**, com interface simplificada (modos claro e escuro) e módulo local de conexão com WhatsApp por QR Code.

## Atendimento multiusuário · piloto

Para o ensaio isolado no Windows execute `npm ci --ignore-scripts` e abra **Testar-Atendimento.cmd**. Use [a porta 8788](http://127.0.0.1:8788). O banco e a sessão ficam em `%LOCALAPPDATA%\Notare\piloto-multi`. Mantenha o terminal aberto durante o teste. A conta vinculada pode receber mensagens de múltiplos números. Use uma conta dedicada.

O modo **Iniciar-Equipe.cmd** requer configuração local prévia de rede e certificado. Consulte [Windows](deploy/WINDOWS.md). Para uma instalação local comum siga abaixo.

Use Node.js 22.23 ou mais recente. No Windows abra **Iniciar-Atendimento.cmd**. Pelo terminal execute:

```bash
npm ci --ignore-scripts
npm run live
```

No primeiro acesso crie uma senha longa no terminal e confirme. Abra [o painel local](http://127.0.0.1:8787) e entre como **admin**. O servidor entrega `live/public/index.html`. Crie contas individuais e valide permissões antes de vincular o WhatsApp. O QR conecta uma conta de verdade e aceita múltiplos contatos. Use um número exclusivo de teste e mensagens fictícias.

As estações devem acessar o mesmo servidor. O SQLite e a sessão ficam por padrão em `~/.notare`. Clonar o Git não transfere esses dados. Veja [API e operação](live/API.md), [implantação e backups](deploy/README.md) e [roteiro de homologação](HOMOLOGACAO.md).

O arquivo `index.html` na raiz é apenas para treinamento. O comando `npm start` continua reservado à caixa antiga de um único telefone. Nenhum dos dois importa dados para o painel multiusuário.

## Treinamento e caixas de teste separadas

- **Caixa de atendimento (`index.html`)** — fila **Abertos / Meus / Na fila**, ficha sob demanda, notas internas, transferências, equipe, supervisão, administração, pedidos (Kanban), triagem, agenda, consultas, créditos e política de privacidade.
- **Guia de treinamento (`tutorial.html`)** — manual interativo em 14 seções com exercício prático.
- **Conexão real com WhatsApp por QR (`whatsapp/qr-server.cjs`)** — baseada no fluxo de vínculo de aparelho do [Pega Oferta](https://github.com/matheusmongarde/pega-oferta) com `@whiskeysockets/baileys`, isolada para um único telefone de teste autorizado.
- **Modo alternativo Cloud API (`whatsapp/server.cjs`)** — mantido como opção secundária em `npm run cloud` (veja [whatsapp/LEIA-ME.md](./whatsapp/LEIA-ME.md)).

## Como usar

### 1. Demonstração e treinamento (sem instalar nada)

Abra `index.html` diretamente no navegador (ou `tutorial.html` para acompanhar o guia de treinamento).

### 2. Teste real do WhatsApp por QR Code

**Requisitos:** Node.js `>= 22.12.0` e dois celulares de teste (um para o número vinculado como atendente e outro como cliente autorizado).

#### No Windows

Execute **`Iniciar-WhatsApp.cmd`**. Na primeira vez, o script instala as dependências com `npm ci --ignore-scripts --no-fund`, inicia o servidor local em `127.0.0.1:3977` e abre a caixa privada no navegador.

#### Em Linux, macOS ou via terminal

```bash
npm ci --ignore-scripts
npm start
```

Abra no navegador **deste mesmo computador** o endereço completo exibido no terminal (`http://127.0.0.1:3977/#<chave-de-sessao>`).

#### Passo a passo na caixa local

1. Informe o **celular do cliente de teste** no formato internacional (`55` + DDD + número, apenas dígitos) e a **assinatura** que será adicionada em cada resposta.
2. Clique em **Conectar WhatsApp** e aguarde o QR Code.
3. No WhatsApp do celular atendente, acesse **Aparelhos conectados → Conectar um aparelho** e leia o QR Code exibido na tela.
4. Pelo celular autorizado do cliente, envie uma mensagem de texto para o número vinculado.
5. Na caixa local, clique em **Assumir atendimento**, escreva a resposta e confirme o destinatário e a assinatura antes do envio.
6. Ao encerrar o teste, clique em **Desvincular e limpar** e confirme a remoção em **Aparelhos conectados** no celular.

## Segurança, privacidade e limites do piloto

- **Conexão não oficial:** o vínculo via Baileys não utiliza a API oficial da Meta e está sujeito a desconexões ou restrições da conta. Use preferencialmente um número secundário e dados fictícios.
- **Sessão fora do repositório:** os arquivos de autenticação ficam na pasta de dados do usuário (`%LOCALAPPDATA%\Notare\whatsapp-test` no Windows ou `~/.local/share/Notare/whatsapp-test` em Linux/macOS), nunca dentro do projeto Git.
- **Isolamento do piloto:** apenas mensagens de texto do número autorizado são exibidas (até 150 mensagens em memória). Grupos, canais, listas de transmissão, histórico antigo e ecos são ignorados; anexos não são baixados.
- **Sem exposição na rede:** o servidor escuta exclusivamente em `127.0.0.1:3977` e exige o token de sessão gerado a cada execução.

## Testes automatizados

```bash
npm test
npm run test:ui
```

- `npm test` cobre armazenamento, Cloud API, QR, canal multicontato, API SQLite e relatórios. O teste de navegador dos relatórios depende de Chrome ou Edge.
- `node --test tests/backup.cjs` valida a rotina de backup. A suíte de interface também exercita o painel multiusuário com canal simulado.
- `npm run test:ui` executa os fluxos completos no navegador (`tests/fluxos.cjs`), auditoria responsiva e de acessibilidade (`tests/mobile.cjs`) e testes de interface da caixa local (`tests/caixa.cjs`).

## Autor, créditos e licenças

- **Autor:** Henrique ([@PoxaRicky](https://github.com/PoxaRicky))
- **Licença do projeto:** [MIT](./LICENSE)
- **Identidade visual:** inspirada no ZapFlow OS de Matheus Mongarde ([MIT](./visual/LICENSE-ZapFlow.txt)) e na referência [estilo-mongarde](https://github.com/xCONEx/estilo-mongarde).
- **Fluxo de conexão por QR:** inspirado no [Pega Oferta](https://github.com/matheusmongarde/pega-oferta) ([MIT](./LICENSE-Pega-Oferta.txt)) com `@whiskeysockets/baileys`.
- **Ícones e tipografia:** [Lucide](./visual/LICENSE-lucide-static.txt), [Plus Jakarta Sans](./visual/LICENSE-plus-jakarta-sans.txt) e [IBM Plex Mono](./visual/LICENSE-ibm-plex-mono.txt).
